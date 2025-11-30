import React, { useState } from 'react';
import { InterviewTopic, Language } from '../types';
import { ArrowRight, Code, Server, Terminal, Database, Cpu, Globe, Layout, Braces, Languages } from 'lucide-react';

interface SetupScreenProps {
  onStart: (topic: InterviewTopic, language: Language) => void;
}

const SetupScreen: React.FC<SetupScreenProps> = ({ onStart }) => {
  const [selectedTopic, setSelectedTopic] = useState<InterviewTopic>(InterviewTopic.REACT);
  const [selectedLanguage, setSelectedLanguage] = useState<Language>(Language.ENGLISH);

  const topics = [
    { id: InterviewTopic.REACT, icon: <Code className="w-6 h-6" />, color: "from-blue-400 to-cyan-300" },
    { id: InterviewTopic.NODEJS, icon: <Server className="w-6 h-6" />, color: "from-green-400 to-emerald-300" },
    { id: InterviewTopic.PYTHON, icon: <Terminal className="w-6 h-6" />, color: "from-yellow-400 to-orange-300" },
    { id: InterviewTopic.WEB_DEV, icon: <Layout className="w-6 h-6" />, color: "from-pink-400 to-rose-300" },
    { id: InterviewTopic.SOFTWARE_DEV, icon: <Braces className="w-6 h-6" />, color: "from-cyan-400 to-blue-300" },
    { id: InterviewTopic.SYSTEM_DESIGN, icon: <Database className="w-6 h-6" />, color: "from-purple-400 to-pink-300" },
    { id: InterviewTopic.DEVOPS, icon: <Cpu className="w-6 h-6" />, color: "from-indigo-400 to-violet-300" },
    { id: InterviewTopic.GENERAL_IT, icon: <Globe className="w-6 h-6" />, color: "from-gray-400 to-slate-300" },
  ];

  return (
    <div className="min-h-screen bg-slate-900 flex flex-col items-center justify-center p-6 relative overflow-hidden">
      
      {/* Background Decor */}
      <div className="absolute top-0 left-0 w-96 h-96 bg-purple-600/20 rounded-full blur-[100px] -translate-x-1/2 -translate-y-1/2 pointer-events-none"></div>
      <div className="absolute bottom-0 right-0 w-96 h-96 bg-blue-600/20 rounded-full blur-[100px] translate-x-1/2 translate-y-1/2 pointer-events-none"></div>

      <div className="max-w-5xl w-full z-10">
        <div className="text-center mb-10">
           <h1 className="text-5xl md:text-7xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-indigo-300 via-purple-300 to-pink-300 mb-6 tracking-tight">
             TechInterview.ai
           </h1>
           <p className="text-slate-400 text-xl max-w-2xl mx-auto leading-relaxed">
             Master your next technical interview with our AI-powered real-time simulator.
           </p>
        </div>

        {/* Language Selection */}
        <div className="flex justify-center mb-10">
          <div className="bg-slate-800 p-1.5 rounded-2xl flex items-center border border-slate-700 shadow-xl">
            <div className="px-4 text-slate-400 flex items-center gap-2">
              <Languages className="w-4 h-4" />
              <span className="text-sm font-medium">Language</span>
            </div>
            <button 
              onClick={() => setSelectedLanguage(Language.ENGLISH)}
              className={`px-6 py-2 rounded-xl text-sm font-bold transition-all ${
                selectedLanguage === Language.ENGLISH 
                ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-500/25' 
                : 'text-slate-400 hover:text-white'
              }`}
            >
              English
            </button>
            <button 
              onClick={() => setSelectedLanguage(Language.HINDI)}
              className={`px-6 py-2 rounded-xl text-sm font-bold transition-all ${
                selectedLanguage === Language.HINDI 
                ? 'bg-orange-600 text-white shadow-lg shadow-orange-500/25' 
                : 'text-slate-400 hover:text-white'
              }`}
            >
              Hindi (हिंदी)
            </button>
          </div>
        </div>

        {/* Topics Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-12">
           {topics.map((item) => (
             <button
               key={item.id}
               onClick={() => setSelectedTopic(item.id)}
               className={`relative group p-5 rounded-2xl border transition-all duration-300 text-left overflow-hidden ${
                 selectedTopic === item.id 
                   ? 'bg-slate-800 border-indigo-500 shadow-[0_0_30px_rgba(99,102,241,0.3)]' 
                   : 'bg-slate-800/50 border-slate-700 hover:border-slate-600 hover:bg-slate-800'
               }`}
             >
               <div className={`absolute top-0 left-0 w-1 h-full bg-gradient-to-b ${item.color} opacity-0 group-hover:opacity-100 transition-opacity ${selectedTopic === item.id ? 'opacity-100' : ''}`}></div>
               <div className="mb-3 text-slate-200">
                 {item.icon}
               </div>
               <h3 className="text-md font-semibold text-white mb-1">{item.id}</h3>
               
               {selectedTopic === item.id && (
                 <div className="absolute top-4 right-4 w-2 h-2 bg-indigo-500 rounded-full shadow-[0_0_10px_#6366f1]"></div>
               )}
             </button>
           ))}
        </div>

        <div className="flex justify-center">
          <button
            onClick={() => onStart(selectedTopic, selectedLanguage)}
            className="group relative inline-flex items-center justify-center px-8 py-4 font-bold text-white transition-all duration-200 bg-indigo-600 font-lg rounded-full focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-600 hover:bg-indigo-700 hover:shadow-lg hover:shadow-indigo-500/30"
          >
            <span className="mr-2 text-lg">Start Interview</span>
            <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
          </button>
        </div>
        
        <p className="mt-8 text-center text-slate-500 text-sm">
           Requires camera and microphone permissions.
        </p>
      </div>
    </div>
  );
};

export default SetupScreen;