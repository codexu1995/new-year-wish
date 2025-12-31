import { NextResponse } from 'next/server';
import OpenAI from 'openai';

// 初始化 OpenAI 客户端 (DeepSeek 兼容 OpenAI 协议)
// 如果没有 Key，将在后续逻辑中使用 Mock
const client = process.env.DEEPSEEK_API_KEY 
  ? new OpenAI({
      baseURL: 'https://api.deepseek.com',
      apiKey: process.env.DEEPSEEK_API_KEY,
    })
  : null;

export async function POST(request: Request) {
  try {
    const { wish, username, gender, ageRange, profession, movieType } = await request.json();

    if (!wish || !username) {
      return NextResponse.json({ error: 'Missing wish or username' }, { status: 400 });
    }

    // Mock 模式
    if (!client) {
      console.log('DeepSeek API Key missing, using mock response');
      await new Promise(resolve => setTimeout(resolve, 2000)); // 模拟延迟
      const mockScript = `（演示模式 - ${movieType}风格）\n\n场景：未来都市顶层办公室，落地窗外霓虹闪烁。\n\n主角信息：${username} (${gender === 'male' ? '男' : '女'}, ${ageRange}岁, 职业:${profession})\n\n旁白：星河流转，梦想照进现实。${profession} ${username} 站在人生巅峰。\n\n${username}（自信地）：${wish}，终于实现了！\n\n画面流转，${username}看着屏幕上跳动的数据，嘴角上扬，周围掌声雷动...（此处省略生成内容）\n\n旁白：未来已来，所愿皆成！`;
      return NextResponse.json({
        script: mockScript
      });
    }

    // 真实调用
    const systemPrompt = `你是一个专业的微电影编剧和视觉导演。
任务：根据用户提供的[名字]、[性别]、[年龄段]、[职业]、[愿望]以及喜欢的[电影类型]，创作一个“愿望成真”的简短微电影剧本。

请严格按照以下 JSON 格式返回内容（不要包含 markdown 代码块标记，直接返回 JSON）：
{
  "script": "剧本内容...",
  "searchQueries": ["优先搜索词", "备选搜索词"],
  "imagePrompt": "兜底画面描述...",
  "actionPrompt": "动作和环境指导提示词..."
}

关键要求：
1. **资源搜索策略 (searchQueries)**：
   - **核心逻辑（重要）**：
     - **仔细分析[愿望]字段**：如果愿望中提到了**知名人物、虚构角色、特定IP**（例如："齐天大圣"、"孙悟空"、"刘亦菲"、"钢铁侠"），**搜索词必须优先搜索该角色**，而不是用户的名字。
     - **不要搜索普通用户名字**：如果用户名字看起来是普通人名（如"张伟"、"李明"），搜它是搜不到好图的，甚至会搜到杂乱信息。此时**必须忽略用户名字**，转而搜索愿望中的名人，或者符合用户特征的通用描述（如"帅气 程序员 全身照"）。
     - **组合搜索**：尝试搜索“角色 + 场景”的组合。
   - **防变形策略**：
     - 为了防止生成的视频画面人物被拉扁或变形，**搜索的图片必须是横屏（Wide）的**。
     - 必须在搜索词中加入 **"横屏"**, **"壁纸"**, **"16:9"**, **"Wide"**, **"High Resolution"** 等词汇。
     - 尽量搜索 **"全身照" (Full body)** 或 **"中远景"**，避免大头照。
   - **示例**：
     - 用户愿望："跟齐天大圣坐地铁"。 搜索词：["齐天大圣 坐地铁 横屏", "孙悟空 现代 地铁 剧照", "齐天大圣 全身照 霸气"] (绝对不要搜"张伟 齐天大圣")。
     - 用户愿望："和刘亦菲热气球"。 搜索词：["刘亦菲 热气球 横屏 壁纸", "刘亦菲 全身照 唯美 宽屏 16:9"]。

2. **actionPrompt (至关重要：场景融合与比例自适应)**：
   - 用户反馈：图片容易被拉扁，且没有融入场景。
   - **你的任务**：编写 Prompt 指导 AI 进行构图修正和场景重绘。
   - **必须包含**：
     - **比例修正指令**： "Composition: Wide cinematic shot. Ensure the character maintains natural proportions. Do not stretch or squash the face. If the reference is a portrait, extend the background laterally to fill the 16:9 frame."
     - **环境重绘**：详细描述新环境，覆盖原图背景。
     - **动作描述**：自然的动作。
   - **格式示例**：
     "Wide angle cinematic shot. [比例修正: The character is centered with natural proportions, do not distort]. The character is now [新场景: walking in a futuristic city]. Background is [细节: neon lights, rain, cyberpuk style]. Action: [动作: looking around with curiosity]."
   - 必须英文书写。

3. **imagePrompt (兜底/辅助)**：如果连“刘亦菲”都搜不到，我们只能靠 AI 画一个。描述必须极度详细，指定为宽画幅。
4. **script（剧本）**：视频时长**10秒**，剧情要饱满。
5. **风格匹配**：符合用户选择的电影类型。`;

    const userContent = `用户信息：
    - 名字：${username}
    - 性别：${gender === 'male' ? '男' : '女'}
    - 年龄段：${ageRange}
    - 职业：${profession}
    - 喜欢的电影类型：${movieType}
    - 2025新年愿望：${wish}`;

    const completion = await client.chat.completions.create({
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userContent }
      ],
      model: "deepseek-chat",
      response_format: { type: "json_object" }
    });

    const content = completion.choices[0].message.content;
    let result;
    try {
        result = JSON.parse(content || "{}");
    } catch (e) {
        // Fallback if not valid JSON
        result = { script: content, imagePrompt: `A cinematic shot of ${username} as a ${profession}, ${movieType} style.` };
    }
    
    return NextResponse.json(result);

  } catch (error) {
    console.error('Error in deepseek route:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
