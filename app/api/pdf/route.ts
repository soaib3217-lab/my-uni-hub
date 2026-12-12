import { NextResponse } from 'next/server';

const MAX_PDF_BYTES = 5_200_000; // Stay safely under Netlify Functions' 6 MB response cap

function extractDriveFileId(rawUrl: string): string | null {
    if (!rawUrl) return null;
    const pathMatch = rawUrl.match(/\/d\/([a-zA-Z0-9_-]+)/);
    if (pathMatch?.[1]) return pathMatch[1];
    const queryMatch = rawUrl.match(/[?&]id=([a-zA-Z0-9_-]+)/);
    if (queryMatch?.[1]) return queryMatch[1];
    return null;
}

export async function GET(request: Request) {
    const { searchParams } = new URL(request.url);
    const rawUrl = searchParams.get('url') || '';
    const directId = searchParams.get('id') || '';

    const fileId =
        directId && /^[a-zA-Z0-9_-]+$/.test(directId)
            ? directId
            : extractDriveFileId(rawUrl);

    if (!fileId) {
        return NextResponse.json(
            { fallback: true, reason: 'unsupported_url' },
            { status: 422 }
        );
    }

    const downloadUrl = `https://drive.google.com/uc?export=download&id=${fileId}`;

    try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 15_000);

        const res = await fetch(downloadUrl, {
            redirect: 'follow',
            headers: {
                'User-Agent':
                    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
            },
            signal: controller.signal,
        });

        clearTimeout(timeoutId);

        if (!res.ok) {
            return NextResponse.json(
                { fallback: true, reason: `upstream_${res.status}` },
                { status: 422 }
            );
        }

        const contentLengthHeader = res.headers.get('content-length');
        if (contentLengthHeader) {
            const declaredLength = parseInt(contentLengthHeader, 10);
            if (!Number.isNaN(declaredLength) && declaredLength > MAX_PDF_BYTES) {
                return NextResponse.json(
                    { fallback: true, reason: 'too_large' },
                    { status: 413 }
                );
            }
        }

        const contentType = (res.headers.get('content-type') || '').toLowerCase();
        if (contentType.includes('text/html')) {
            return NextResponse.json(
                { fallback: true, reason: 'not_pdf' },
                { status: 422 }
            );
        }

        const buffer = await res.arrayBuffer();
        if (buffer.byteLength > MAX_PDF_BYTES) {
            return NextResponse.json(
                { fallback: true, reason: 'too_large' },
                { status: 413 }
            );
        }

        // Verify %PDF- magic header (0x25 0x50 0x44 0x46 0x2D)
        if (buffer.byteLength < 5) {
            return NextResponse.json(
                { fallback: true, reason: 'not_pdf' },
                { status: 422 }
            );
        }
        const header = new Uint8Array(buffer, 0, 5);
        const isPdfMagic =
            header[0] === 0x25 &&
            header[1] === 0x50 &&
            header[2] === 0x44 &&
            header[3] === 0x46 &&
            header[4] === 0x2d;

        if (!isPdfMagic) {
            return NextResponse.json(
                { fallback: true, reason: 'not_pdf' },
                { status: 422 }
            );
        }

        return new NextResponse(buffer, {
            status: 200,
            headers: {
                'Content-Type': 'application/pdf',
                'Content-Length': String(buffer.byteLength),
                'Cache-Control': 'public, max-age=3600, s-maxage=86400',
            },
        });
    } catch {
        return NextResponse.json(
            { fallback: true, reason: 'fetch_error' },
            { status: 502 }
        );
    }
}
