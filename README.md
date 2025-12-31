# 2025 新年愿望成真生成器

这是一个基于 Next.js 开发的生成式 AI 演示项目。用户输入邀请码和新年愿望，AI 会自动扩写剧本并生成庆祝视频。

## 功能特点

- 🧧 **邀请码验证**：输入 `2025` 进入系统。
- 📝 **剧本扩写**：接入 DeepSeek API，将一句话愿望扩写为微电影剧本。
- 🎬 **视频生成**：接入阿里云通义万相 (Wanx) API，根据剧本生成视频。
- 🚀 **演示模式**：如果没有配置 API Key，系统会自动运行 Mock 模式，展示预设效果。

## 🐳 Docker 部署 (推荐)

如果你不想手动安装 Node.js 环境，可以直接使用 Docker 运行：

### 1. 构建并启动
确保已安装 Docker 和 Docker Compose，然后在根目录运行：

```bash
docker-compose up -d --build
```

### 2. 访问
打开浏览器访问 [http://localhost:3000](http://localhost:3000)。

### 3. 环境变量
你可以在 `docker-compose.yml` 或 `.env.local` 文件中配置 API Key。

## 快速开始 (本地开发)

### 1. 环境准备
确保你的电脑上安装了 [Node.js](https://nodejs.org/) (推荐 v18 或更高版本)。

### 2. 安装依赖
在项目根目录下打开终端，运行：
```bash
npm install
```

### 3. 运行项目
```bash
npm run dev
```
打开浏览器访问 [http://localhost:3000](http://localhost:3000)。

## 配置 API Key (可选)

如果你想使用真实的 AI 生成功能，请在根目录下创建或修改 `.env.local` 文件：

```env
# DeepSeek API Key (https://platform.deepseek.com/)
DEEPSEEK_API_KEY=sk-xxxxxxxxxxxxxxxx

# 阿里云 DashScope API Key (https://dashscope.console.aliyun.com/)
DASHSCOPE_API_KEY=sk-xxxxxxxxxxxxxxxx
```

如果不配置，系统将使用内置的模拟数据进行演示。

## 技术栈

- **框架**: Next.js 14 (App Router)
- **语言**: TypeScript
- **样式**: Tailwind CSS
- **AI 模型**: DeepSeek Chat, Aliyun Wanx (通义万相)

## 目录结构

- `app/page.tsx`: 主要的前端页面逻辑。
- `app/api/deepseek`: 处理剧本扩写的后端 API。
- `app/api/wanx`: 处理视频生成的后端 API。
