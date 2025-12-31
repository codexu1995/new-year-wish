import { NextResponse } from 'next/server';
import axios from 'axios';

const DASHSCOPE_API_KEY = process.env.DASHSCOPE_API_KEY;

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const taskId = searchParams.get('taskId');

  if (!taskId) {
    return NextResponse.json({ error: 'Missing taskId' }, { status: 400 });
  }

  // Mock 模式处理
  if (taskId.startsWith('mock-task-id-')) {
    // 简单的 Mock 状态机：基于时间或者随机
    // 这里为了演示，假设每次查询都有 50% 概率完成，或者第一次 pending 第二次 success
    // 我们可以用 taskId 里的时间戳来判断，模拟 5 秒后完成
    const timestamp = parseInt(taskId.split('-')[3]);
    const now = Date.now();
    
    if (now - timestamp < 5000) {
        return NextResponse.json({
            status: 'RUNNING',
            progress: Math.floor((now - timestamp) / 50) // 0-100
        });
    } else {
        return NextResponse.json({
            status: 'SUCCEEDED',
            videoUrl: 'https://cloud.video.taobao.com/play/u/1/p/1/e/6/t/1/464835660237.mp4' // 示例视频链接 (淘宝/阿里云公开示例)
        });
    }
  }

  // 真实调用
  try {
    const response = await axios.get(
      `https://dashscope.aliyuncs.com/api/v1/tasks/${taskId}`,
      {
        headers: {
          'Authorization': `Bearer ${DASHSCOPE_API_KEY}`
        }
      }
    );

    const taskStatus = response.data.output.task_status; // PENDING, RUNNING, SUCCEEDED, FAILED
    const videoUrl = response.data.output.video_url; // 假设成功后在这里

    // 阿里云返回结构可能不同，这里做适配
    // 通常是 output: { task_status: 'SUCCEEDED', results: [{ url: '...' }] }
    
    if (taskStatus === 'SUCCEEDED') {
        // 尝试获取 URL
        const url = response.data.output.results?.[0]?.url || response.data.output.video_url;
        return NextResponse.json({ status: 'SUCCEEDED', videoUrl: url });
    } else if (taskStatus === 'FAILED') {
        return NextResponse.json({ status: 'FAILED', error: response.data.output.message });
    } else {
        return NextResponse.json({ status: 'RUNNING' });
    }

  } catch (error: any) {
    const errorData = error.response?.data;
    console.error('Error checking wanx status:', errorData || error.message);
    
    if (errorData) {
        return NextResponse.json({ 
            error: errorData.message || 'Check status failed',
            code: errorData.code 
        }, { status: error.response?.status || 500 });
    }
    return NextResponse.json({ error: 'Check status failed' }, { status: 500 });
  }
}
