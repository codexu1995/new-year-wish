import { NextResponse } from 'next/server';
import axios from 'axios';

const DASHSCOPE_API_KEY = process.env.DASHSCOPE_API_KEY;

// 辅助函数：轮询文生图任务状态
async function pollImageGeneration(taskId: string, apiKey: string): Promise<string> {
    const maxRetries = 30; // 30次 * 2秒 = 60秒超时
    let retries = 0;

    while (retries < maxRetries) {
        await new Promise(resolve => setTimeout(resolve, 2000));
        
        const response = await axios.get(
            `https://dashscope.aliyuncs.com/api/v1/tasks/${taskId}`,
            {
                headers: { 'Authorization': `Bearer ${apiKey}` }
            }
        );

        const status = response.data.output.task_status;
        if (status === 'SUCCEEDED') {
            if (response.data.output.results && response.data.output.results[0].url) {
                return response.data.output.results[0].url;
            }
             if (response.data.output.task_result && response.data.output.task_result.results && response.data.output.task_result.results[0].url) {
                 return response.data.output.task_result.results[0].url;
             }
             console.log("Image Gen Success but URL path unclear:", JSON.stringify(response.data));
             throw new Error("Image generated but URL not found in response");
        } else if (status === 'FAILED') {
            throw new Error(`Image generation failed: ${JSON.stringify(response.data.output)}`);
        }
        retries++;
    }
    throw new Error("Image generation timed out");
}

// 辅助函数：网络图片搜索 (使用 Bing Scraper)
async function searchImageFromBing(query: string): Promise<{ murl: string | null, turl: string | null }> {
    try {
        console.log(`Searching image for: ${query}`);
        // 模拟浏览器请求 Bing Images
        const response = await axios.get(`https://www.bing.com/images/search?q=${encodeURIComponent(query)}&first=1`, {
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'
            }
        });

        const html = response.data;
        
        // 提取原图 (murl)
        const murlMatch = html.match(/murl&quot;:&quot;(.*?)&quot;/);
        const murl = murlMatch ? murlMatch[1] : null;

        // 提取 Bing 托管图 (turl/thumbnailUrl) - 通常是 tse*.mm.bing.net 域名，稳定且无防盗链
        const turlMatch = html.match(/turl&quot;:&quot;(.*?)&quot;/);
        const turl = turlMatch ? turlMatch[1] : null;

        if (murl || turl) {
            console.log(`Found images for "${query}" - murl: ${murl ? 'yes' : 'no'}, turl: ${turl ? 'yes' : 'no'}`);
            return { murl, turl };
        }
        
        console.warn(`No image found for query: ${query}`);
        return { murl: null, turl: null };
    } catch (error) {
        console.error(`Image search failed for "${query}":`, error);
        return { murl: null, turl: null };
    }
}

export async function POST(request: Request) {
  try {
    // 兼容旧版 searchQuery 参数，虽然前端已经改为 searchQueries
    const body = await request.json();
    const { script, imagePrompt, actionPrompt } = body;
    let searchQueries = body.searchQueries;
    if (!searchQueries && body.searchQuery) {
        searchQueries = [body.searchQuery];
    }

    if (!script) {
      return NextResponse.json({ error: 'Missing script' }, { status: 400 });
    }

    // Mock 模式
    if (!DASHSCOPE_API_KEY || DASHSCOPE_API_KEY === 'your_dashscope_api_key_here') {
      console.log('DashScope API Key missing, using mock response');
      await new Promise(resolve => setTimeout(resolve, 1000));
      return NextResponse.json({ 
        taskId: 'mock-task-id-' + Date.now(),
        status: 'SUBMITTED' 
      });
    }

    let imgUrl = "";

    // Step 1: 优先尝试网络搜索 (多级搜索策略)
    // 遍历 searchQueries 数组，直到找到图片为止
    if (searchQueries && Array.isArray(searchQueries)) {
        for (const query of searchQueries) {
            console.log(`Attempting search with query: ${query}`);
            const { murl, turl } = await searchImageFromBing(query);
            
            // 策略调整：根据用户反馈，直接传 URL 给万相，不进行中间转存。
            // 优先使用 Bing 托管图 (turl)，因为它是微软服务器，速度快且稳定，不会出现 "Download timed out"。
            // 如果没有 turl，才尝试原图 (murl)。
            
            if (turl) {
                imgUrl = turl;
                console.log(`Using Bing hosted thumbnail (stable) for "${query}": ${imgUrl}`);
                break; 
            } else if (murl) {
                imgUrl = murl;
                console.log(`Using original source image (risky) for "${query}": ${imgUrl}`);
                break;
            } else {
                console.log(`All image attempts failed for "${query}", trying next query...`);
            }
        }
    }

    // Step 2: 如果网络搜索失败，则使用 AI 生成定妆照
    if (!imgUrl && imagePrompt) {
        console.log("Starting Image Generation with prompt:", imagePrompt.substring(0, 50) + "...");
        
        // 调用 Wanx 文生图 (wanx-v1)
        const imageRes = await axios.post(
            'https://dashscope.aliyuncs.com/api/v1/services/aigc/text2image/image-synthesis',
            {
                model: "wanx-v1",
                input: {
                    prompt: imagePrompt
                },
                parameters: {
                    style: "<auto>",
                    size: "1280*720",
                    n: 1
                }
            },
            {
                headers: {
                    'Authorization': `Bearer ${DASHSCOPE_API_KEY}`,
                    'X-DashScope-Async': 'enable',
                    'Content-Type': 'application/json'
                }
            }
        );

        if (imageRes.data && imageRes.data.output && imageRes.data.output.task_id) {
            const imageTaskId = imageRes.data.output.task_id;
            // 轮询等待图片生成完成
            imgUrl = await pollImageGeneration(imageTaskId, DASHSCOPE_API_KEY);
            console.log("AI Image Generated:", imgUrl);
        } else {
            console.warn("Failed to start image generation task, proceeding without image.");
        }
    }

    // Step 3: 调用图生视频 (wan2.6-i2v) 或 文生视频 (wan2.6-t2v)
    // 如果成功获取了图片 (无论是搜索还是生成)，则使用 i2v；否则回退到 t2v
    const model = imgUrl ? "wan2.6-i2v" : "wan2.6-t2v";
    
    // 关键逻辑优化：
    // 如果是 I2V 模式，Prompt 必须极度精简，只描述动作，严禁描述人物外貌，否则会重绘人物。
    // 如果是 T2V 模式，Prompt 必须详细，包含剧本内容。
    let prompt = "";
    if (model === "wan2.6-i2v") {
        // I2V 模式：用户抱怨只有动作没有场景
        // 策略调整：将 actionPrompt (包含场景描述) 放在最前面，并显式要求 AI 融合人物到新场景
        prompt = `${actionPrompt} The character in the video must be the same person as in the reference image, but placed in the new environment described above. Keep the face consistent.`;
    } else {
        // T2V 模式：使用完整 script
        prompt = `电影级画质，高细节。基于以下剧本生成视频画面：${script.substring(0, 900)}`;
    }
    
    const inputPayload: any = {
        prompt: prompt
    };
    if (imgUrl) {
        inputPayload.img_url = imgUrl;
    }

    console.log(`Starting Video Generation using model: ${model}`);
    console.log(`Prompt used: ${prompt}`);

    const response = await axios.post(
      'https://dashscope.aliyuncs.com/api/v1/services/aigc/video-generation/video-synthesis',
      {
        model: model,
        input: inputPayload,
        parameters: {
          size: "1280*720",
          duration: 10,
          prompt_extend: true
        }
      },
      {
        headers: {
          'Authorization': `Bearer ${DASHSCOPE_API_KEY}`,
          'X-DashScope-Async': 'enable',
          'Content-Type': 'application/json'
        }
      }
    );

    // 异步任务会返回 output.task_id
    if (response.data && response.data.output && response.data.output.task_id) {
        return NextResponse.json({ 
            taskId: response.data.output.task_id,
            status: 'SUBMITTED',
            modelUsed: model,
            sourceType: imgUrl ? (searchQueries && imgUrl.includes('bing') ? 'search' : 'generation') : 'none'
        });
    } else {
        throw new Error('Failed to get task_id from DashScope');
    }

  } catch (error: any) {
    const errorData = error.response?.data;
    console.error('Error in wanx route:', errorData || error.message);
    
    // 透传详细错误信息给前端，便于展示具体原因（如 Arrearage）
    if (errorData) {
        return NextResponse.json({ 
            error: errorData.message || 'Video generation failed',
            code: errorData.code,
            details: errorData 
        }, { status: error.response?.status || 500 });
    }

    return NextResponse.json({ error: 'Video generation failed: ' + error.message }, { status: 500 });
  }
}
