import { NextResponse } from 'next/server';

export async function POST(request: Request) {
  try {
    const { code } = await request.json();
    
    // 获取环境变量中的邀请码，支持逗号分隔的多个码
    const envCodes = (process.env.INVITE_CODE || "2025").split(',').map(c => c.trim());
    
    // 简单的清理
    const inputCode = (code || "").trim();
    
    if (envCodes.includes(inputCode)) {
      return NextResponse.json({ valid: true });
    } else {
      return NextResponse.json({ valid: false }, { status: 401 });
    }
  } catch (error) {
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
