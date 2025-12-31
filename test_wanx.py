import os
import json
import time
import urllib.request
import urllib.error

# 1. 获取 API Key
def get_api_key():
    # 优先从环境变量获取
    api_key = os.environ.get('DASHSCOPE_API_KEY')
    if api_key:
        return api_key
    
    # 尝试从 .env.local 读取
    try:
        env_path = os.path.join(os.path.dirname(__file__), '.env.local')
        if os.path.exists(env_path):
            with open(env_path, 'r', encoding='utf-8') as f:
                for line in f:
                    if line.strip().startswith('DASHSCOPE_API_KEY='):
                        return line.split('=', 1)[1].strip()
    except Exception as e:
        print(f"读取 .env.local 失败: {e}")
    
    return None

API_KEY = get_api_key()

if not API_KEY:
    print("❌ 未找到 DASHSCOPE_API_KEY，请检查 .env.local 文件或设置环境变量。")
    exit(1)

# 2. 定义测试故事
my_story = """
18岁的少年在秋叶原遇见古相思曲里18岁的陆鸢
"""

# 3. 执行测试
def run_test():
    print("🚀 开始测试通义万相 (Wanx) 视频生成...")
    print("-" * 40)
    print(f"📝 使用剧本: {my_story.strip()}")
    print("-" * 40)

    try:
        # Step 1: 提交任务
        prompt = f"电影级画质，高细节。基于以下剧本生成视频画面：{my_story.strip()[:900]}"
        
        print("⏳ 正在提交任务...")
        
        submit_url = 'https://dashscope.aliyuncs.com/api/v1/services/aigc/video-generation/video-synthesis'
        headers = {
            'Authorization': f'Bearer {API_KEY}',
            'X-DashScope-Async': 'enable',
            'Content-Type': 'application/json'
        }
        data = {
            "model": "wan2.6-t2v",
            "input": {
                "prompt": prompt
            },
            "parameters": {
                "size": "1280*720",
                "duration": 10,
                "prompt_extend": True
            }
        }

        req = urllib.request.Request(submit_url, data=json.dumps(data).encode('utf-8'), headers=headers, method='POST')
        
        with urllib.request.urlopen(req) as response:
            submit_res = json.loads(response.read().decode('utf-8'))
            
        if 'output' not in submit_res or 'task_id' not in submit_res['output']:
             print(f"❌ 提交失败: {submit_res}")
             return

        task_id = submit_res['output']['task_id']
        print(f"✅ 任务已提交，Task ID: {task_id}")

        # Step 2: 轮询状态
        print("⏳ 正在等待生成结果 (每5秒检查一次)...")
        
        status = 'PENDING'
        video_url = ''
        
        while status not in ['SUCCEEDED', 'FAILED', 'UNKNOWN']:
            time.sleep(5)
            
            check_url = f'https://dashscope.aliyuncs.com/api/v1/tasks/{task_id}'
            check_req = urllib.request.Request(check_url, headers={'Authorization': f'Bearer {API_KEY}'}, method='GET')
            
            with urllib.request.urlopen(check_req) as response:
                check_res = json.loads(response.read().decode('utf-8'))
                
            status = check_res['output']['task_status']
            print(f"... 当前状态: {status}")
            
            if status == 'SUCCEEDED':
                video_url = check_res['output']['video_url']
            elif status == 'FAILED':
                print(f"❌ 生成失败: {check_res['output']}")

        if video_url:
            print("-" * 40)
            print("🎉 视频生成成功！")
            print(f"🔗 视频链接: {video_url}")
            print("-" * 40)

    except urllib.error.HTTPError as e:
        error_content = e.read().decode('utf-8')
        print(f"❌ 请求发生 HTTP 错误: {e.code} - {error_content}")
    except Exception as e:
        print(f"❌ 发生错误: {e}")

if __name__ == "__main__":
    run_test()
