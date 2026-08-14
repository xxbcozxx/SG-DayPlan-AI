import React, { useEffect } from 'react';
import { MessageSquare, Sparkles } from 'lucide-react';

export const DisqusComments: React.FC = () => {
  useEffect(() => {
    // Configure disqus_config before script loads
    (window as any).disqus_config = function (this: any) {
      this.page.url = window.location.href.split('#')[0];
      this.page.identifier = 'singapore-ai-day-planner-discussion';
    };

    const existingEmbed = document.getElementById('disqus-embed-script');

    if ((window as any).DISQUS) {
      try {
        (window as any).DISQUS.reset({
          reload: true,
          config: function (this: any) {
            this.page.identifier = 'singapore-ai-day-planner-discussion';
            this.page.url = window.location.href.split('#')[0];
          },
        });
      } catch (e) {
        // Safe catch for iframe / cross-origin reset
      }
    } else if (!existingEmbed) {
      // Embed script exactly as requested
      const d = document;
      const s = d.createElement('script');
      s.id = 'disqus-embed-script';
      s.src = 'https://agentic-samples.disqus.com/embed.js';
      s.setAttribute('data-timestamp', String(+new Date()));
      s.async = true;
      s.onerror = () => {
        // Fallback gracefully if third-party script blocked by browser sandbox
      };
      (d.head || d.body).appendChild(s);

      // Count script exactly as requested
      if (!document.getElementById('dsq-count-scr')) {
        const countScript = d.createElement('script');
        countScript.id = 'dsq-count-scr';
        countScript.src = '//agentic-samples.disqus.com/count.js';
        countScript.async = true;
        (d.head || d.body).appendChild(countScript);
      }
    }
  }, []);

  return (
    <div className="bg-white border border-gray-200 p-6 sm:p-8 shadow-xs flex flex-col gap-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-gray-100 pb-5">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 bg-black text-white flex items-center justify-center font-bold text-xs shrink-0 uppercase">
            <MessageSquare className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-bold uppercase tracking-widest text-gray-400">
                Community Forum
              </span>
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
            </div>
            <h2 className="text-base sm:text-lg font-light text-gray-900">
              Singapore Community Comments & Trip Reviews
            </h2>
            <p className="text-xs text-gray-500 italic mt-0.5">
              Share local hidden gems, feedback on generated itineraries, sheltered walking updates, and tips.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 text-xs font-mono text-gray-400 shrink-0">
          <Sparkles className="w-3.5 h-3.5 text-amber-500" />
          <span className="text-[10px] uppercase tracking-wider">Disqus Powered Thread</span>
        </div>
      </div>

      {/* Disqus Embed Target Container */}
      <div className="bg-white min-h-[350px]">
        <div id="disqus_thread"></div>
        <noscript>
          Please enable JavaScript to view the{' '}
          <a href="https://disqus.com/?ref_noscript" className="text-black font-semibold underline">
            comments powered by Disqus.
          </a>
        </noscript>
      </div>
    </div>
  );
};
