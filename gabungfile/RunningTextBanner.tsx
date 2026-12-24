import React, { useState, useEffect, useRef } from 'react';
import { supabase } from '../services/supabaseClient';
import { Megaphone } from 'lucide-react';
import { UserRole } from '../types';
import { getActiveLoginTheme, LoginThemeVariant } from '../services/themeSyncService';

interface RunningText {
   id: string;
   text: string;
   roles: string[];
   is_active: boolean;
   interval_minutes: number;
   duration_seconds: number;
   scroll_speed?: number;
}

interface RunningTextBannerProps {
   role: UserRole;
}

export const RunningTextBanner: React.FC<RunningTextBannerProps> = ({ role }) => {
   const [texts, setTexts] = useState<RunningText[]>([]);
   const [activeText, setActiveText] = useState<RunningText | null>(null);
   const [activeTheme, setActiveTheme] = useState<LoginThemeVariant>(() => getActiveLoginTheme());
   const lastShownRef = useRef<Record<string, number>>({});

   useEffect(() => {
      const handleThemeChange = () => setActiveTheme(getActiveLoginTheme());
      window.addEventListener('storage', handleThemeChange);
      window.addEventListener('kalindo_theme_changed', handleThemeChange);
      return () => {
         window.removeEventListener('storage', handleThemeChange);
         window.removeEventListener('kalindo_theme_changed', handleThemeChange);
      };
   }, []);

   useEffect(() => {
      let isMounted = true;

      const fetchTexts = async () => {
         try {
            const { data, error } = await supabase
               .from('running_texts')
               .select('*')
               .eq('is_active', true);

            if (error) {
               if (error.code !== '42P01') console.error('Error fetching running texts:', error);
               return;
            }

            if (isMounted && data) {
               const relevantTexts = data.filter((t: RunningText) => 
                  t.roles.includes('ALL') || t.roles.includes(role)
               );
               setTexts(relevantTexts);
            }
         } catch (err) {
            console.error('Exception fetching running texts:', err);
         }
      };

      fetchTexts();

      const subscription = supabase
         .channel('running_texts_changes')
         .on('postgres_changes', { event: '*', schema: 'public', table: 'running_texts' }, () => {
            fetchTexts();
         })
         .subscribe();

      return () => {
         isMounted = false;
         supabase.removeChannel(subscription);
      };
   }, [role]);

   useEffect(() => {
      if (texts.length === 0) return;

      const checkInterval = setInterval(() => {
         // Don't interrupt if currently showing something
         if (activeText) return;

         const now = Date.now();
         
         // Find the first text that is due to be shown
         const dueText = texts.find(t => {
            const lastShown = lastShownRef.current[t.id] || 0;
            const intervalMs = t.interval_minutes * 60 * 1000;
            return (now - lastShown) >= intervalMs;
         });

         if (dueText) {
            setActiveText(dueText);
            lastShownRef.current[dueText.id] = now;

            // Automatically hide after duration
            setTimeout(() => {
               setActiveText((current) => current?.id === dueText.id ? null : current);
            }, dueText.duration_seconds * 1000);
         }
      }, 5000); // Check every 5 seconds

      return () => clearInterval(checkInterval);
   }, [texts, activeText]);

   if (!activeText) return null;

   const isTema2 = activeTheme === 'tema_2';
   const isTema3 = activeTheme === 'tema_3';

   const barCls = isTema3
      ? 'bg-[#14142B] text-[#FFF5E8] border-b border-[#FDBA4B]/30'
      : isTema2
      ? 'bg-[#0E1B2E] text-white border-b border-white/10'
      : 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white border-b border-white/10';

   const badgeWrapCls = isTema3
      ? 'bg-gradient-to-r from-[#14142B] via-[#14142B]/95 to-transparent'
      : isTema2
      ? 'bg-gradient-to-r from-[#0E1B2E] via-[#0E1B2E]/95 to-transparent'
      : 'bg-gradient-to-r from-blue-700 to-transparent';

   const iconCls = isTema3 ? 'text-[#FDBA4B]' : isTema2 ? 'text-[#F2B705]' : 'text-blue-200';
   const labelCls = isTema3 ? 'text-[#FDBA4B]' : isTema2 ? 'text-[#F2B705]' : 'text-blue-100';
   const sepCls = isTema3 ? 'text-[#FDBA4B]/60' : isTema2 ? 'text-[#F2B705]/50' : 'text-blue-300/50';

   return (
      <div className={`${barCls} shadow-md relative overflow-hidden flex items-center z-[50] animate-in slide-in-from-top-2 fade-in duration-500`}>
         <div className={`pl-4 pr-3 py-2.5 flex-shrink-0 flex items-center gap-2 ${badgeWrapCls} relative z-10 backdrop-blur-sm`}>
            <Megaphone size={16} className={iconCls} />
            <span className={`text-xs font-bold uppercase tracking-wider ${labelCls} hidden sm:inline-block`}>Info</span>
         </div>
         
         {/* Marquee Container */}
         <div className="flex-1 overflow-hidden whitespace-nowrap relative py-2.5 flex items-center h-full">
            <div 
               className="inline-block hover:[animation-play-state:paused] font-semibold text-sm"
               style={{
                  animation: `marquee ${Math.max(activeText.scroll_speed || 30, (activeText.text.length / 50) * (activeText.scroll_speed || 30))}s linear infinite`
               }}
            >
               {activeText.text}
               <span className={`mx-32 ${sepCls}`}>✦</span>
               {activeText.text}
            </div>
         </div>

         <style>{`
            @keyframes marquee {
               0% { transform: translateX(100vw); }
               100% { transform: translateX(-100%); }
            }
         `}</style>
      </div>
   );
};
