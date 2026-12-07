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
`;
