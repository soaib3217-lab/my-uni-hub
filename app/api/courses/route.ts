import { NextResponse } from 'next/server';
import { supabaseServer } from '@/lib/supabaseServer';
import { getAuthenticatedUser, sanitizeString } from '@/lib/security';
import { pregenerateCourseAi, clearCachedAiContent } from '@/lib/aiService';

function extractDriveFileId(url: string): string | null {
    if (!url) return null;
    const match = url.match(/\/d\/([a-zA-Z0-9_-]+)/) || url.match(/[?&]id=([a-zA-Z0-9_-]+)/);
    return match?.[1] || null;
}

async function trashDriveFile(fileId: string): Promise<boolean> {
    const googleScriptUrl = process.env.GOOGLE_SCRIPT_URL || process.env.NEXT_PUBLIC_GOOGLE_SCRIPT_URL;
    if (!googleScriptUrl || !fileId) return false;
    try {
        const res = await fetch(googleScriptUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'text/plain' },
            body: JSON.stringify({ action: 'delete', fileId }),
            redirect: 'follow',
            cache: 'no-store'
        });
        if (!res.ok) return false;
        const text = await res.text();
        try {
            const parsed = JSON.parse(text);
            if (parsed && parsed.success === false) return false;
        } catch {
            // Non-JSON success response from Apps Script
        }
        return true;
    } catch (err) {
        console.error(`Failed to trash Google Drive file ${fileId}:`, err);
        return false;
    }
}

// POST: Add new course material (Requires authentication)
export async function POST(request: Request) {
    try {
        const user = await getAuthenticatedUser();
        if (!user) {
            return NextResponse.json(
                { success: false, error: 'Unauthorized. You must be logged in to upload materials.' },
                { status: 401 }
            );
        }

        let body: any;
        try {
            body = await request.json();
        } catch {
            return NextResponse.json({ success: false, error: 'Invalid JSON request' }, { status: 400 });
        }

        const title = sanitizeString(body.title, 200);
        const course_code = sanitizeString(body.course_code, 50);
        const category = sanitizeString(body.category, 50);
        const year = sanitizeString(body.year, 20);
        const semester = sanitizeString(body.semester, 20);
        const pdf_url = typeof body.pdf_url === 'string' ? body.pdf_url.trim() : '';

        if (!title || !course_code || !pdf_url) {
            return NextResponse.json(
                { success: false, error: 'Title, course code, and valid document URL are required.' },
                { status: 400 }
            );
        }

        // Validate URL protocol
        if (!pdf_url.startsWith('https://') && !pdf_url.startsWith('http://')) {
            return NextResponse.json(
                { success: false, error: 'Invalid file URL protocol.' },
                { status: 400 }
            );
        }

        const { data, error } = await supabaseServer.from('courses').insert({
            title,
            course_code,
            category: category || 'Course Materials',
            year: year || 'Year 1',
            semester: semester || 'Semester 1',
            pdf_url,
            uploader: user.name
        }).select().single();

        if (error) {
            console.error('Course insert error:', error);

            // 🛑 AUTOMATIC ROLLBACK: If database insert fails, remove orphaned file from Google Drive
            const driveMatch = pdf_url.match(/\/d\/([a-zA-Z0-9_-]+)/) || pdf_url.match(/[?&]id=([a-zA-Z0-9_-]+)/);
            if (driveMatch && driveMatch[1]) {
                const fileId = driveMatch[1];
                const googleScriptUrl = process.env.GOOGLE_SCRIPT_URL || process.env.NEXT_PUBLIC_GOOGLE_SCRIPT_URL;
                if (googleScriptUrl) {
                    try {
                        await fetch(googleScriptUrl, {
                            method: 'POST',
                            headers: { 'Content-Type': 'text/plain' },
                            body: JSON.stringify({ action: 'delete', fileId })
                        });
                        console.log(`Cleaned up orphaned Google Drive file ${fileId} after database insert error.`);
                    } catch (cleanupErr) {
                        console.error('Failed to cleanup Drive file on insert error:', cleanupErr);
                    }
                }
            }

            return NextResponse.json({ success: false, error: 'Failed to save course record.' }, { status: 500 });
        }

        // 🤖 Asynchronous Background Pre-generation for Cheat Sheet, Quiz & Flashcards (reads PDF directly)
        if (data?.id) {
            pregenerateCourseAi(data.id, data.title, data.course_code, data.pdf_url).catch(err => {
                console.warn('[Courses API] Background pregeneration error:', err);
            });
        }

        return NextResponse.json({ success: true, course: data });

    } catch (error) {
        console.error('Course API error:', error);
        return NextResponse.json({ success: false, error: 'Server error' }, { status: 500 });
    }
}

// DELETE: Remove course material (Requires uploader ownership or Admin)
export async function DELETE(request: Request) {
    try {
        const user = await getAuthenticatedUser();
        if (!user) {
            return NextResponse.json(
                { success: false, error: 'Unauthorized. Please log in.' },
                { status: 401 }
            );
        }

        const { searchParams } = new URL(request.url);
        const fileId = searchParams.get('id');

        if (!fileId) {
            return NextResponse.json({ success: false, error: 'File ID is required.' }, { status: 400 });
        }

        // 1. Fetch file record to check ownership
        const { data: file, error: fetchError } = await supabaseServer
            .from('courses')
            .select('*')
            .eq('id', fileId)
            .single();

        if (fetchError || !file) {
            return NextResponse.json({ success: false, error: 'File not found.' }, { status: 404 });
        }

        // 2. Authorization check: Only Admin or original Uploader can delete
        const isAdmin = user.role === 'admin' || user.id === 'admin_user';
        const isOwner = file.uploader && file.uploader.toLowerCase() === user.name.toLowerCase();

        if (!isAdmin && !isOwner) {
            return NextResponse.json(
                { success: false, error: 'Forbidden. You do not have permission to delete this file.' },
                { status: 403 }
            );
        }

        // 3. Delete record securely via service role
        const { error: deleteError } = await supabaseServer
            .from('courses')
            .delete()
            .eq('id', fileId);

        if (deleteError) {
            console.error('Course deletion error:', deleteError);
            return NextResponse.json({ success: false, error: 'Failed to delete file record.' }, { status: 500 });
        }

        return NextResponse.json({ success: true, message: 'File deleted successfully.' });

    } catch (error) {
        console.error('Course delete error:', error);
        return NextResponse.json({ success: false, error: 'Server error.' }, { status: 500 });
    }
}

// PATCH: Edit existing course material metadata and/or replace file version (Admin only)
export async function PATCH(request: Request) {
    try {
        const user = await getAuthenticatedUser();
        if (!user) {
            return NextResponse.json(
                { success: false, error: 'Unauthorized. Please log in.' },
                { status: 401 }
            );
        }

        const isAdmin = user.role === 'admin' || user.id === 'admin_user';
        if (!isAdmin) {
            return NextResponse.json(
                { success: false, error: 'Forbidden. Admin privileges required.' },
                { status: 403 }
            );
        }

        let body: any;
        try {
            body = await request.json();
        } catch {
            return NextResponse.json({ success: false, error: 'Invalid JSON request' }, { status: 400 });
        }

        const id = body.id != null ? String(body.id).trim() : '';
        const title = sanitizeString(body.title, 200);
        const course_code = sanitizeString(body.course_code, 50);
        const category = sanitizeString(body.category, 50);
        const year = sanitizeString(body.year, 20);
        const semester = sanitizeString(body.semester, 20);
        const pdf_url = typeof body.pdf_url === 'string' ? body.pdf_url.trim() : '';
        const replaceDriveFile = body.replaceDriveFile !== false;

        if (!id || !title || !course_code) {
            return NextResponse.json(
                { success: false, error: 'File ID, title, and course code are required.' },
                { status: 400 }
            );
        }

        if (pdf_url && !pdf_url.startsWith('https://') && !pdf_url.startsWith('http://')) {
            return NextResponse.json(
                { success: false, error: 'Invalid file URL protocol.' },
                { status: 400 }
            );
        }

        const { data: existing, error: fetchError } = await supabaseServer
            .from('courses')
            .select('*')
            .eq('id', id)
            .single();

        if (fetchError || !existing) {
            return NextResponse.json({ success: false, error: 'File not found.' }, { status: 404 });
        }

        const finalPdfUrl = pdf_url || existing.pdf_url;
        const pdfChanged = Boolean(pdf_url && pdf_url !== existing.pdf_url);
        const oldDriveFileId = extractDriveFileId(existing.pdf_url);
        const newDriveFileId = extractDriveFileId(finalPdfUrl);

        const updatePayload: Record<string, any> = {
            title,
            course_code,
            category: category || existing.category || 'Course Materials',
            year: year || existing.year || 'Year 1',
            semester: semester || existing.semester || 'Semester 1',
            pdf_url: finalPdfUrl
        };

        if (pdfChanged) {
            updatePayload.ai_cheatsheet = null;
            updatePayload.ai_quiz = null;
            updatePayload.ai_flashcards = null;
        }

        let { data: updated, error: updateError } = await supabaseServer
            .from('courses')
            .update(updatePayload)
            .eq('id', id)
            .select()
            .single();

        if (updateError && updateError.message?.includes('ai_flashcards')) {
            const retryPayload = { ...updatePayload };
            delete retryPayload.ai_flashcards;
            const retryRes = await supabaseServer
                .from('courses')
                .update(retryPayload)
                .eq('id', id)
                .select()
                .single();
            updated = retryRes.data;
            updateError = retryRes.error;
        }

        if (updateError || !updated) {
            console.error('Course update error:', updateError);
            if (pdfChanged && newDriveFileId && newDriveFileId !== oldDriveFileId) {
                await trashDriveFile(newDriveFileId);
            }
            return NextResponse.json(
                { success: false, error: 'Failed to update course record.' },
                { status: 500 }
            );
        }

        let oldDriveFileDeleted = false;
        let warning: string | undefined;

        if (pdfChanged) {
            clearCachedAiContent(id);

            if (replaceDriveFile && oldDriveFileId && oldDriveFileId !== newDriveFileId) {
                oldDriveFileDeleted = await trashDriveFile(oldDriveFileId);
                if (!oldDriveFileDeleted) {
                    warning = 'File updated, but the previous Google Drive file could not be trashed automatically.';
                }
            }

            pregenerateCourseAi(updated.id, updated.title, updated.course_code, updated.pdf_url).catch(err => {
                console.warn('[Courses API] Background pregeneration after replace error:', err);
            });
        }

        return NextResponse.json({
            success: true,
            course: updated,
            pdfReplaced: pdfChanged,
            oldDriveFileDeleted,
            warning
        });
    } catch (error) {
        console.error('Course PATCH error:', error);
        return NextResponse.json({ success: false, error: 'Server error.' }, { status: 500 });
    }
}
