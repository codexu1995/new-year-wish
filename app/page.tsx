"use client";

import { useState, useEffect } from "react";
import axios from "axios";
import confetti from "canvas-confetti";
import { MoveRight, Sparkles, ScrollText, Film } from "lucide-react";

export default function Home() {
  const [step, setStep] = useState<"invite" | "wish" | "processing" | "result">("invite");
  
  // Invite Step State
  const [inviteCode, setInviteCode] = useState("");
  const [inviteError, setInviteError] = useState("");

  // Wish Step State
  const [username, setUsername] = useState("");
  const [gender, setGender] = useState("male");
  const [ageRange, setAgeRange] = useState("20-30");
  const [profession, setProfession] = useState("student");
  const [movieType, setMovieType] = useState("sci-fi");
  const [wish, setWish] = useState("");

  // Processing State
  const [statusMessage, setStatusMessage] = useState("");
  const [progress, setProgress] = useState(0);

  // Result State
  const [scriptContent, setScriptContent] = useState("");
  const [videoUrl, setVideoUrl] = useState("");

  // Verify Invite Code
  const handleInviteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = inviteCode.trim();
    
    if (!code) {
      setInviteError("请输入有效的通行令");
      return;
    }

    try {
      // 改为调用后端 API 验证，支持环境变量配置
      const res = await axios.post("/api/verify-invite", { code });
      if (res.data.valid) {
        setStep("wish");
        setInviteError("");
      }
    } catch (error) {
      setInviteError("令牌无效，请输入正确的通行令开启天宫之门");
    }
  };

  // Submit Wish & Start Generation
  const handleWishSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username.trim() || !wish.trim()) return;

    setStep("processing");
    setStatusMessage("正在飞书传书至凌霄宝殿...");
    setProgress(10);

    try {
      // 1. Generate Script & Image Prompt (DeepSeek)
      const scriptRes = await axios.post("/api/deepseek", { username, wish, gender, ageRange, profession, movieType });
      const { script, searchQueries, imagePrompt, actionPrompt } = scriptRes.data;
      setScriptContent(script);
      setStatusMessage(`文曲星君已批复，正去人间寻觅【${searchQueries[0]}】...`);
      setProgress(30);

      // 2. Start Video Generation (Search Image -> I2V)
      // 传递 searchQueries, imagePrompt, actionPrompt 和 script 给 Wanx 接口
      const videoRes = await axios.post("/api/wanx", { script, searchQueries, imagePrompt, actionPrompt });
      const taskId = videoRes.data.taskId;
      setStatusMessage("天宫画师正在绘制愿景，请仙友稍候...");
      
      // 3. Poll for Status
      const pollInterval = setInterval(async () => {
        try {
          const statusRes = await axios.get(`/api/wanx/status?taskId=${taskId}`);
          const { status, videoUrl: url, progress: taskProgress } = statusRes.data;

          if (status === "SUCCEEDED" && url) {
            clearInterval(pollInterval);
            setVideoUrl(url);
            setStep("result");
            fireConfetti();
          } else if (status === "FAILED") {
            clearInterval(pollInterval);
            setStatusMessage("天机不可泄露，生成失败，请重试。");
            alert("生成失败：" + (statusRes.data.error || "未知错误"));
            setStep("wish");
          } else {
            if (taskProgress) {
                setProgress(40 + (taskProgress / 2)); 
            } else {
                setProgress((prev) => Math.min(prev + 1, 95));
            }
          }
        } catch (err: any) {
          console.error("Polling error", err);
          // 如果轮询期间遇到欠费或其他严重错误，停止轮询
          const errorData = err.response?.data;
          if (errorData?.code === 'Arrearage') {
              clearInterval(pollInterval);
              setStatusMessage("账户欠费，已停止生成。");
              alert("⚠️ 生成中断：阿里云账户欠费 (Arrearage)");
              setStep("wish");
          }
        }
      }, 3000);

    } catch (error: any) {
      console.error("Submission error:", error);
      
      const errorData = error.response?.data;
      if (errorData?.code === 'Arrearage') {
          alert("⚠️ 生成失败：阿里云账户余额不足 (Arrearage)\n\n请前往阿里云控制台充值 DashScope 服务，或联系管理员。\n\n详情：Access denied, please make sure your account is in good standing.");
      } else if (errorData?.error) {
          alert(`生成失败：${errorData.error}`);
      } else {
          alert("处理请求时发生错误，请稍后重试。");
      }
      
      setStep("wish");
    }
  };

  const fireConfetti = () => {
    const duration = 3 * 1000;
    const animationEnd = Date.now() + duration;
    const defaults = { startVelocity: 30, spread: 360, ticks: 60, zIndex: 0 };
    const random = (min: number, max: number) => Math.random() * (max - min) + min;

    const interval: any = setInterval(function () {
      const timeLeft = animationEnd - Date.now();
      if (timeLeft <= 0) return clearInterval(interval);
      const particleCount = 50 * (timeLeft / duration);
      confetti({ ...defaults, particleCount, origin: { x: random(0.1, 0.3), y: Math.random() - 0.2 }, colors: ['#ff0000', '#ffd700'] });
      confetti({ ...defaults, particleCount, origin: { x: random(0.7, 0.9), y: Math.random() - 0.2 }, colors: ['#ff0000', '#ffd700'] });
    }, 250);
  };

  return (
    <main className="flex min-h-screen flex-col items-center justify-center p-4 relative overflow-hidden font-serif">
      {/* 🏮 天宫背景装饰 */}
      <div className="absolute inset-0 z-0">
        {/* 祥云背景 */}
        <div className="absolute top-0 left-0 w-full h-full opacity-10 bg-cover bg-center animate-pulse" style={{ backgroundImage: "url('https://img.alicdn.com/imgextra/i2/O1CN01Z7z6zR1z7z6zR1z7z_!!6000000006666-2-tps-1920-1080.png')" }}></div>
        
        {/* 左上角灯笼 */}
        <div className="absolute -top-10 left-10 w-24 h-40 lantern-swing z-10">
            <div className="w-full h-full bg-red-600 rounded-full shadow-[0_0_50px_rgba(255,0,0,0.6)] border-4 border-yellow-600 flex items-center justify-center">
                <span className="text-yellow-400 text-4xl font-bold">福</span>
            </div>
            <div className="w-1 h-20 bg-yellow-600 mx-auto"></div>
            <div className="w-4 h-4 bg-yellow-600 rounded-full mx-auto -mt-1"></div>
        </div>

        {/* 右上角灯笼 */}
        <div className="absolute -top-10 right-10 w-24 h-40 lantern-swing z-10" style={{ animationDelay: '1s' }}>
            <div className="w-full h-full bg-red-600 rounded-full shadow-[0_0_50px_rgba(255,0,0,0.6)] border-4 border-yellow-600 flex items-center justify-center">
                <span className="text-yellow-400 text-4xl font-bold">春</span>
            </div>
            <div className="w-1 h-20 bg-yellow-600 mx-auto"></div>
            <div className="w-4 h-4 bg-yellow-600 rounded-full mx-auto -mt-1"></div>
        </div>
      </div>

      <div className="z-10 w-full max-w-lg bg-red-900/80 backdrop-blur-md p-8 rounded-3xl shadow-[0_0_60px_rgba(255,215,0,0.2)] border-2 border-yellow-600/50 relative">
        {/* 边角装饰 */}
        <div className="absolute top-4 left-4 w-8 h-8 border-t-4 border-l-4 border-yellow-500 rounded-tl-lg"></div>
        <div className="absolute top-4 right-4 w-8 h-8 border-t-4 border-r-4 border-yellow-500 rounded-tr-lg"></div>
        <div className="absolute bottom-4 left-4 w-8 h-8 border-b-4 border-l-4 border-yellow-500 rounded-bl-lg"></div>
        <div className="absolute bottom-4 right-4 w-8 h-8 border-b-4 border-r-4 border-yellow-500 rounded-br-lg"></div>

        <h1 className="text-4xl font-bold text-center mb-8 text-transparent bg-clip-text bg-gradient-to-b from-yellow-200 to-yellow-500 drop-shadow-sm flex items-center justify-center gap-3">
            <Sparkles className="w-8 h-8 text-yellow-400" />
            <span>金马贺岁 · 愿望显化</span>
            <Sparkles className="w-8 h-8 text-yellow-400" />
          </h1>

        {step === "invite" && (
          <form onSubmit={handleInviteSubmit} className="space-y-8 animate-fade-in-up">
            <div className="text-center space-y-2">
                <p className="text-yellow-200/80 text-lg">请输入天宫通行令</p>
                <div className="relative">
                    <input
                        type="text"
                        value={inviteCode}
                        onChange={(e) => setInviteCode(e.target.value)}
                        className="w-full px-6 py-4 text-center text-2xl tracking-widest rounded-xl bg-red-950/50 border-2 border-yellow-600/50 focus:outline-none focus:border-yellow-400 text-yellow-100 placeholder-red-800/50"
                        placeholder="****"
                    />
                </div>
                {inviteError && <p className="text-red-300 text-sm font-medium bg-red-950/30 py-1 px-3 rounded-full inline-block">{inviteError}</p>}
            </div>
            <button
              type="submit"
              className="w-full py-4 bg-gradient-to-r from-yellow-600 to-yellow-500 hover:from-yellow-500 hover:to-yellow-400 text-red-900 rounded-xl font-bold text-xl shadow-lg transform transition hover:scale-[1.02] flex items-center justify-center gap-2"
            >
              开启仙门 <MoveRight className="w-5 h-5" />
            </button>
          </form>
        )}

        {step === "wish" && (
          <form onSubmit={handleWishSubmit} className="space-y-6 animate-fade-in-up">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="block text-yellow-200 text-sm font-medium ml-1">仙友尊姓</label>
                <input
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="w-full px-4 py-3 rounded-xl bg-red-950/50 border border-yellow-600/30 focus:outline-none focus:border-yellow-400 text-yellow-50 placeholder-red-400/50"
                  placeholder="请输入您的名字"
                />
              </div>
              <div className="space-y-2">
                <label className="block text-yellow-200 text-sm font-medium ml-1">性别</label>
                <select
                  value={gender}
                  onChange={(e) => setGender(e.target.value)}
                  className="w-full px-4 py-3 rounded-xl bg-red-950/50 border border-yellow-600/30 focus:outline-none focus:border-yellow-400 text-yellow-50"
                >
                  <option value="male">男</option>
                  <option value="female">女</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="block text-yellow-200 text-sm font-medium ml-1">仙龄</label>
                <select
                  value={ageRange}
                  onChange={(e) => setAgeRange(e.target.value)}
                  className="w-full px-4 py-3 rounded-xl bg-red-950/50 border border-yellow-600/30 focus:outline-none focus:border-yellow-400 text-yellow-50"
                >
                  <option value="20-30">20-30 岁</option>
                  <option value="30-40">30-40 岁</option>
                  <option value="40-50">40-50 岁</option>
                </select>
              </div>
              <div className="space-y-2">
                <label className="block text-yellow-200 text-sm font-medium ml-1">职业</label>
                <select
                  value={profession}
                  onChange={(e) => setProfession(e.target.value)}
                  className="w-full px-4 py-3 rounded-xl bg-red-950/50 border border-yellow-600/30 focus:outline-none focus:border-yellow-400 text-yellow-50"
                >
                  <option value="student">学生</option>
                  <option value="programmer">程序员</option>
                  <option value="designer">设计师</option>
                  <option value="teacher">教师</option>
                  <option value="doctor">医生</option>
                  <option value="finance">金融/财务</option>
                  <option value="marketing">运营/市场</option>
                  <option value="freelancer">自由职业</option>
                  <option value="other">其他</option>
                </select>
              </div>
              <div className="space-y-2">
                <label className="block text-yellow-200 text-sm font-medium ml-1">偏好风格</label>
                <select
                  value={movieType}
                  onChange={(e) => setMovieType(e.target.value)}
                  className="w-full px-4 py-3 rounded-xl bg-red-950/50 border border-yellow-600/30 focus:outline-none focus:border-yellow-400 text-yellow-50"
                >
                  <option value="sci-fi">科幻未来</option>
                  <option value="romance">浪漫爱情</option>
                  <option value="comedy">欢乐喜剧</option>
                  <option value="action">热血动作</option>
                  <option value="fantasy">神话奇幻</option>
                  <option value="documentary">纪实感人</option>
                </select>
              </div>
            </div>

            <div className="space-y-2">
              <label className="block text-yellow-200 text-sm font-medium ml-1">新年祈愿</label>
              <textarea
                required
                value={wish}
                onChange={(e) => setWish(e.target.value)}
                rows={4}
                className="w-full px-4 py-3 rounded-xl bg-red-950/50 border border-yellow-600/30 focus:outline-none focus:border-yellow-400 text-yellow-50 placeholder-red-400/50 resize-none"
                placeholder="例如：阖家安康，财运亨通，心想事成..."
              />
            </div>
            <button
              type="submit"
              className="w-full py-4 bg-gradient-to-r from-yellow-600 to-yellow-500 hover:from-yellow-500 hover:to-yellow-400 text-red-900 rounded-xl font-bold text-xl shadow-lg transform transition hover:scale-[1.02] flex items-center justify-center gap-2"
            >
              <ScrollText className="w-5 h-5" /> 呈递愿望
            </button>
          </form>
        )}

        {step === "processing" && (
          <div className="text-center py-12 space-y-8 animate-fade-in">
            <div className="relative w-32 h-32 mx-auto">
              <div className="absolute inset-0 border-4 border-red-800 rounded-full animate-pulse"></div>
              <div className="absolute inset-2 border-4 border-yellow-500 rounded-full border-t-transparent animate-spin"></div>
              <div className="absolute inset-0 flex items-center justify-center">
                 <span className="text-4xl">🧧</span>
              </div>
            </div>
            
            <div className="space-y-3">
                <p className="text-xl font-medium text-yellow-200 animate-pulse">{statusMessage}</p>
                <div className="w-full bg-red-950 rounded-full h-3 border border-yellow-900/50 overflow-hidden">
                <div 
                    className="bg-gradient-to-r from-yellow-600 to-yellow-400 h-full rounded-full transition-all duration-700 ease-out shadow-[0_0_10px_#ffd700]" 
                    style={{ width: `${progress}%` }}
                ></div>
                </div>
            </div>
          </div>
        )}

        {step === "result" && (
          <div className="space-y-6 animate-fade-in">
            <div className="bg-black rounded-xl overflow-hidden shadow-2xl border-2 border-yellow-600/50 aspect-video relative group">
              <video 
                src={videoUrl} 
                controls 
                autoPlay 
                loop
                className="w-full h-full object-cover"
              />
            </div>
            
            <div className="bg-red-950/50 p-6 rounded-xl border border-yellow-600/20 relative">
               <Film className="absolute top-4 right-4 text-yellow-600/20 w-12 h-12" />
              <h3 className="font-bold text-yellow-400 mb-3 text-lg border-b border-yellow-600/30 pb-2 inline-block">天宫赐福剧本</h3>
              <p className="text-yellow-100/90 leading-relaxed whitespace-pre-wrap font-light text-justify">
                {scriptContent}
              </p>
            </div>

            <button
              onClick={() => {
                setStep("wish");
                setVideoUrl("");
                setScriptContent("");
                setWish("");
                setGender("male");
                setAgeRange("20-30");
                setProfession("student");
                setMovieType("sci-fi");
              }}
              className="w-full py-4 bg-transparent border-2 border-yellow-600/50 text-yellow-400 hover:bg-yellow-600/10 rounded-xl font-bold text-lg transition-colors flex items-center justify-center gap-2"
            >
              <Sparkles className="w-5 h-5" /> 再许一愿
            </button>
          </div>
        )}
      </div>
      
      <div className="mt-8 text-xs text-yellow-600/60 font-mono tracking-widest uppercase">
        Designed for 2025 Lunar New Year
      </div>
    </main>
  );
}
