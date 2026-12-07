// Estilos de MATI (se inyectan al abrirla; nada en el arranque). Paleta cálida rosa-violeta con el brillo cian del holograma de DUNA.
export const CSS = `
.mati-av{display:inline-block;flex:none;position:relative;line-height:0}
.mati-av svg{width:100%;height:100%;display:block;overflow:visible;filter:drop-shadow(0 0 6px rgba(255,143,198,.45)) drop-shadow(0 0 14px rgba(155,123,255,.3))}
.mati-av.talk svg{filter:drop-shadow(0 0 8px rgba(255,143,198,.75)) drop-shadow(0 0 20px rgba(79,230,255,.4))}
.mati-head .head-id{gap:.55rem}
.mati-sub{transition:opacity .2s}
.mati-tasks-btn{position:relative}
.mati-badge{position:absolute;top:2px;right:0;min-width:17px;height:17px;padding:0 4px;border-radius:9px;background:#FF5C9A;color:#fff;font-size:.66rem;line-height:17px;text-align:center;font-weight:800}
.mati-roles{display:flex;gap:.4rem;justify-content:center;padding:.45rem .75rem;background:color-mix(in srgb,var(--panel,#fff) 88%,transparent);border-bottom:1px solid var(--line,rgba(0,0,0,.08));backdrop-filter:blur(8px);position:relative;z-index:2}
.mati-pill{flex:1;max-width:190px;border:1.5px solid color-mix(in srgb,#B07BFF 40%,transparent);background:transparent;color:var(--ink,#222);border-radius:999px;padding:.42rem .8rem;font:inherit;font-weight:700;font-size:.88rem;cursor:pointer;transition:background .25s,color .25s,transform .15s,box-shadow .25s}
.mati-pill:active{transform:scale(.96)}
.mati-pill.on{background:linear-gradient(135deg,#FF8FC6,#B07BFF);color:#fff;border-color:transparent;box-shadow:0 4px 14px rgba(176,123,255,.35)}
.mati-conv[data-role=amigo] .mati-pill.on{background:linear-gradient(135deg,#6FD8CB,#8F9BFF)}
.mati-hero{display:flex;flex-direction:column;align-items:center;text-align:center;gap:.4rem;padding:1.2rem 1rem .4rem}
.mati-hero.small{padding:.6rem 1rem 0}
.mati-hero h3{margin:.2rem 0 0;font-size:1.2rem}
.mati-hero p{margin:.1rem auto 0;max-width:30rem}
.mati-b{background:linear-gradient(160deg,color-mix(in srgb,#FFE0EE 70%,var(--them,#fff)),color-mix(in srgb,#EFE6FF 70%,var(--them,#fff)))!important;color:#2B1B3D!important}
.mati-conv[data-role=amigo] .mati-b{background:linear-gradient(160deg,color-mix(in srgb,#DDF7F3 70%,var(--them,#fff)),color-mix(in srgb,#E6EAFF 70%,var(--them,#fff)))!important}
.mati-label{color:#B0357A!important}
.mati-conv[data-role=amigo] .mati-label{color:#2C7C8F!important}
.mati-rem{box-shadow:0 0 0 2px rgba(255,143,198,.55)}
.mati-tasks{display:flex;flex-direction:column;gap:.3rem;margin:.45rem 0 .15rem}
.mati-task-chip{display:flex;align-items:center;gap:.4rem;padding:.35rem .55rem;border-radius:12px;background:rgba(255,255,255,.7);font-size:.84rem;border:1px solid rgba(176,123,255,.25)}
.mati-task-chip span{flex:1;min-width:0;overflow-wrap:anywhere}
.mati-task-chip em{font-style:normal;font-weight:700;color:#7A4BD8;white-space:nowrap;font-size:.78rem}
.mati-task-chip.done span,.mati-task-chip.delete span{text-decoration:line-through;opacity:.7}
.mati-help{margin-top:.55rem;padding:.6rem .7rem;border-radius:14px;background:#fff;border:1.5px solid #FF8FC6;display:flex;flex-direction:column;gap:.25rem}
.mati-help .row-btns{justify-content:flex-start;margin-top:.3rem;flex-wrap:wrap}
.mati-help a{text-decoration:none}
.mati-quick{display:flex;gap:.4rem;overflow-x:auto;padding:0 .2rem .4rem;scrollbar-width:none}
.mati-quick:empty{display:none}
.mati-quick .chip{white-space:nowrap}
.mati-intro p{margin:.35rem 0;line-height:1.4}
.mati-intro .center{display:flex;justify-content:center;padding:.3rem 0 .4rem}
.mati-add{display:grid;grid-template-columns:1fr auto auto;gap:.4rem;align-items:center}
.mati-add input{min-width:0}
.mati-trow{display:flex;align-items:center;gap:.6rem;padding:.55rem .2rem;border-bottom:1px solid var(--line,rgba(0,0,0,.08))}
.mati-trow .grow{display:flex;flex-direction:column;min-width:0;flex:1}
.mati-trow .grow span{overflow-wrap:anywhere}
.mati-trow small{color:var(--ink3,#777)}
.mati-trow.late small{color:#D0453B;font-weight:700}
.mati-trow.done .grow span{text-decoration:line-through;opacity:.6}
.mati-sum{padding:.6rem .75rem;border-radius:14px;background:color-mix(in srgb,#EFE6FF 60%,transparent);margin-bottom:.6rem}
.mati-sum p{margin:.25rem 0 0;line-height:1.4}
.mati-moods{margin-bottom:.6rem}
.mati-moods div{display:flex;gap:.25rem;flex-wrap:wrap;margin-top:.3rem;font-size:1.25rem}
.mati-row .title .mati-tag{margin-left:.35rem;font-size:.62rem;font-weight:800;padding:.08rem .38rem;border-radius:6px;background:linear-gradient(135deg,#FF8FC6,#B07BFF);color:#fff;vertical-align:middle}
.small{font-size:.82rem}
@media (max-width:400px){.mati-pill{font-size:.8rem;padding:.38rem .5rem}.mati-add{grid-template-columns:1fr auto}.mati-add input[type=text]{grid-column:1/-1}}
@media (max-height:520px){.mati-hero{padding:.4rem 1rem 0}.mati-hero .mati-av{width:72px!important;height:72px!important}.mati-roles{padding:.25rem .6rem}}
@media (prefers-reduced-motion:reduce){.mati-pill{transition:none}}

/* ===== Modo llamada (MATI en vivo) ===== */
.mati-call{position:fixed;inset:0;z-index:9000;display:flex;flex-direction:column;align-items:center;gap:.6rem;padding:max(.8rem,env(safe-area-inset-top)) 1rem max(1rem,env(safe-area-inset-bottom));color:#fff;
  background:radial-gradient(120% 80% at 50% 30%,#3a1d5e 0%,#1b1030 55%,#0c0818 100%);animation:mcIn .28s ease-out;overflow:hidden}
.mati-call[data-role=amigo]{background:radial-gradient(120% 80% at 50% 30%,#10465a 0%,#0e2233 55%,#07111b 100%)}
.mati-call.bye{animation:mcOut .26s ease-in forwards}
@keyframes mcIn{from{opacity:0;transform:scale(1.03)}to{opacity:1;transform:none}}
@keyframes mcOut{to{opacity:0;transform:scale(.98)}}
.mc-top{width:100%;max-width:560px;display:flex;align-items:center;gap:.6rem;font-size:1rem}
.mc-top b{font-size:1.15rem;letter-spacing:.04em;text-shadow:0 0 12px #ff8fc6}
.mc-live{font-size:.75rem;font-weight:800;color:#ff8fc6;letter-spacing:.06em}
.mati-call[data-role=amigo] .mc-live{color:#7fe3d0}
.mc-timer{margin-left:auto;font-variant-numeric:tabular-nums;opacity:.8}
.mc-av{position:relative;display:grid;place-items:center;margin-top:min(4vh,2rem);flex:0 0 auto}
.mc-av .mati-av{position:relative;z-index:1}
.mc-level{position:absolute;inset:-14%;border-radius:50%;pointer-events:none}
.mc-level i{position:absolute;inset:0;border-radius:50%;border:2px solid rgba(255,143,198,.55);transform:scale(calc(.86 + var(--l,0) * .3));opacity:calc(.15 + var(--l,0) * .85);transition:transform .08s linear,opacity .08s linear}
.mati-call[data-role=amigo] .mc-level i{border-color:rgba(127,227,208,.6)}
.mati-call:not([data-state=listening]) .mc-level i{opacity:.08}
.mc-status{font-weight:700;font-size:1.05rem;min-height:1.4em;opacity:.95}
.mati-call[data-state=listening] .mc-status::before{content:'';display:inline-block;width:.55em;height:.55em;border-radius:50%;background:#ff5d8f;margin-right:.45em;vertical-align:.05em;animation:mcDot 1.2s ease-in-out infinite}
@keyframes mcDot{50%{opacity:.25}}
.mc-caps{width:100%;max-width:560px;flex:1 1 auto;min-height:0;overflow:auto;display:flex;flex-direction:column;gap:.45rem;padding:.2rem .2rem .4rem;-webkit-mask-image:linear-gradient(transparent,#000 12%)}
.mc-caps p{margin:0;line-height:1.38;font-size:clamp(1rem,2.6vw,1.15rem)}
.mc-you{color:#d9cdf5;font-style:italic;align-self:flex-end;text-align:right;max-width:92%}
.mc-you:not(:empty)::before{content:'Tú: ';font-style:normal;font-weight:700;opacity:.7}
.mc-her{color:#fff;max-width:96%;font-weight:500}
.mc-her:not(:empty)::before{content:'MATI: ';font-weight:800;color:#ff8fc6}
.mati-call[data-role=amigo] .mc-her:not(:empty)::before{color:#7fe3d0}
.mc-src{display:flex;flex-wrap:wrap;gap:.3rem .5rem;font-size:.78rem;opacity:.85}
.mc-src a{color:#cfe8ff;text-decoration:underline;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.mc-caps .mati-help{color:#222}
.mc-bar{display:flex;gap:clamp(1rem,7vw,2.4rem);justify-content:center;align-items:flex-end;padding-top:.4rem}
.mc-btn{display:flex;flex-direction:column;align-items:center;gap:.3rem;background:none;border:0;color:#fff;font:inherit;cursor:pointer}
.mc-btn svg,.mc-btn .mc-emo{width:64px;height:64px;padding:18px;border-radius:50%;background:rgba(255,255,255,.14);box-sizing:border-box;display:grid;place-items:center;font-size:1.5rem;transition:transform .15s,background .15s}
.mc-btn:active svg,.mc-btn:active .mc-emo{transform:scale(.94)}
.mc-btn.on svg{background:#fff;color:#1b1030}
.mc-btn.end svg{background:#e5484d}
.mc-btn small{font-size:.78rem;opacity:.85}
.mc-note{margin:0;font-size:.74rem;opacity:.6;text-align:center;max-width:460px}
.mati-call-btn{background:linear-gradient(135deg,#FF8FC6,#B07BFF);color:#fff!important;border-radius:50%}
.mati-call-cta{display:flex;align-items:center;justify-content:center;gap:.5rem;margin:.6rem auto 0;padding:.6rem 1.1rem;border-radius:999px;border:0;font-weight:800;color:#fff;background:linear-gradient(135deg,#FF8FC6,#B07BFF);box-shadow:0 6px 18px rgba(176,123,255,.35);cursor:pointer}
.mati-src{display:flex;flex-wrap:wrap;gap:.25rem .45rem;margin-top:.35rem;font-size:.75rem}
.mati-src a{color:inherit;opacity:.75;text-decoration:underline;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.mati-topic{display:flex;align-items:center;gap:.5rem;padding:.45rem .2rem;border-bottom:1px solid var(--line,rgba(0,0,0,.08))}
.mati-topic .grow{flex:1;min-width:0}
.mati-topic small{display:block;color:var(--ink3,#777)}
.mati-topic.cerrado span{opacity:.6}
@media (max-height:620px){.mc-av{margin-top:0}.mc-btn svg,.mc-btn .mc-emo{width:54px;height:54px;padding:14px}.mc-note{display:none}}
@media (orientation:landscape) and (max-height:520px){.mati-call{display:grid;grid-template-columns:auto 1fr;grid-template-rows:auto auto 1fr auto;column-gap:1.2rem}.mc-top{grid-column:1/-1;max-width:none}.mc-av{grid-row:2/5;margin:0 1.4rem}.mc-status,.mc-caps,.mc-bar{grid-column:2}}
@media (prefers-reduced-motion:reduce){.mati-call,.mati-call.bye{animation:none}.mc-level i{transition:none}}
`;
