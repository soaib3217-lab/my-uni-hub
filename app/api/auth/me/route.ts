import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import jwt from 'jsonwebtoken';
import { supabaseServer } from '@/lib/supabaseServer';

const JWT_SECRET = process.env.JWT_SECRET || 'fallback_secret_for_dev_only';

export async function GET() {
    try {
        const cookieStore = await cookies();
        const token = cookieStore.get('auth_token')?.value;

        if (!token) {
            return NextResponse.json({ success: false, user: null }, { status: 401 });
        }

        const decoded: any = jwt.verify(token, JWT_SECRET);
        const userObj: any = { ...decoded };
        const tokenIssuedIso = decoded.iat ? new Date(decoded.iat * 1000).toISOString() : null;

        if (decoded.role === 'student' && decoded.id) {
            try {
                const { data: student } = await supabaseServer
                    .from('students')
                    .select('*')
                    .eq('id', decoded.id)
                    .single();
                if (student) {
                    userObj.traffic_count = student.traffic_count || 0;
                    userObj.login_count = student.login_count || 0;
                    userObj.last_login_at = student.last_visited_at || tokenIssuedIso;

                    let memberSince: string | null = student.created_at || null;
                    if (!memberSince) {
                        const { data: earliestLog } = await supabaseServer
                            .from('traffic_logs')
                            .select('visited_at')
                            .eq('student_id', decoded.id)
                            .order('visited_at', { ascending: true })
                            .limit(1)
                            .maybeSingle();
                        memberSince = earliestLog?.visited_at || student.last_visited_at || tokenIssuedIso;
                    }
                    userObj.member_since = memberSince;
                }
            } catch {
                // Graceful fallback to token data if db read fails
            }
        } else if (decoded.role === 'admin') {
            userObj.last_login_at = tokenIssuedIso;
        }

        return NextResponse.json({ success: true, user: userObj });
    } catch (error) {
        return NextResponse.json({ success: false, user: null }, { status: 401 });
    }
}
