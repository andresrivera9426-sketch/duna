// Estilos del saludo holograma (se inyectan al mostrarlo; solo CSS propio, sin recursos externos).
export const CSS = `
.holo{--hc:color-mix(in srgb,var(--brand-d,#6FD8CB) 45%,#4FE6FF);--hc2:color-mix(in srgb,var(--brand-d,#6FD8CB) 70%,#BFFBFF);position:fixed;left:50%;bottom:calc(var(--sab,0px) + 5.4rem);z-index:40;width:min(calc(100vw - 1.2rem - var(--sal,0px) - var(--sar,0px)),350px);transform:translateX(-50%);pointer-events:none;contain:layout paint;color:#EAFDFF;font-family:inherit}
.holo-card{pointer-events:auto;cursor:pointer;position:relative;display:grid;grid-template-columns:104px 1fr;align-items:center;gap:.35rem;min-height:128px;padding:.35rem .9rem .35rem .2rem;border-radius:22px;background:linear-gradient(135deg,rgba(5,20,28,.94),rgba(7,30,40,.86));border:1px solid color-mix(in srgb,var(--hc) 45%,transparent);box-shadow:0 0 0 1px rgba(255,255,255,.03) inset,0 14px 40px -12px color-mix(in srgb,var(--hc) 70%,#000),0 0 26px -6px color-mix(in srgb,var(--hc) 55%,transparent);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);overflow:hidden;opacity:0;transform:translateY(14px) scale(.96);animation:holoIn .5s cubic-bezier(.2,.8,.2,1) forwards;-webkit-tap-highlight-color:transparent;font:inherit;text-align:left;color:inherit;width:100%}
.holo.out .holo-card{animation:holoOut .38s ease-in forwards}
.holo-card::before{content:'';position:absolute;inset:0;background:repeating-linear-gradient(0deg,rgba(150,245,255,.07) 0 1px,transparent 1px 3px);animation:holoScan 1.4s linear infinite;pointer-events:none;opacity:.9}
.holo-card::after{content:'';position:absolute;left:0;right:0;top:-30%;height:30%;background:linear-gradient(180deg,transparent,color-mix(in srgb,var(--hc) 28%,transparent),transparent);animation:holoSweep 2.1s ease-in-out infinite;pointer-events:none}
.holo-stage{position:relative;height:118px;align-self:end}
.holo-fx{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
.holo-beam{position:absolute;left:50%;bottom:16px;width:76px;height:96px;transform:translateX(-50%);background:linear-gradient(0deg,color-mix(in srgb,var(--hc) 55%,transparent),color-mix(in srgb,var(--hc) 10%,transparent) 70%,transparent);clip-path:polygon(18% 100%,82% 100%,100% 0,0 0);animation:holoBeam 1.6s ease-in-out infinite;filter:blur(.4px)}
.holo-base{position:absolute;left:50%;bottom:6px;width:70px;height:20px;transform:translateX(-50%)}
.holo-base i{position:absolute;inset:0;border-radius:50%;border:1.5px solid var(--hc);box-shadow:0 0 10px var(--hc),inset 0 0 8px color-mix(in srgb,var(--hc) 60%,transparent);background:radial-gradient(ellipse at center,color-mix(in srgb,var(--hc) 45%,transparent),transparent 70%)}
.holo-base i+i{inset:0;background:none;box-shadow:none;border-width:1px;opacity:0;animation:holoRipple 2s ease-out infinite}
.holo-fig{position:absolute;left:50%;bottom:20px;width:70px;height:86px;transform:translateX(-50%);animation:holoFloat 3s ease-in-out infinite,holoFlicker 2.6s steps(1,end) infinite,holoMat .7s steps(14,end) both}
.holo-fig svg{width:100%;height:100%;display:block;overflow:visible;filter:drop-shadow(0 0 6px var(--hc)) drop-shadow(0 0 14px color-mix(in srgb,var(--hc) 60%,transparent))}
.holo-txt{position:relative;z-index:1;display:flex;flex-direction:column;gap:.25rem;min-width:0;padding:.3rem 0;text-shadow:0 0 12px color-mix(in srgb,var(--hc) 70%,transparent)}
.holo-ia{font-size:.62rem;letter-spacing:.14em;text-transform:uppercase;font-weight:800;color:var(--hc2);opacity:.9}
.holo-t{font-size:1.12rem;font-weight:800;line-height:1.15;animation:holoType .7s steps(18,end) .35s both}
.holo-l{font-size:.86rem;line-height:1.3;color:#CFEFF3;animation:holoType .9s steps(26,end) .6s both}
.holo-skip{position:absolute;right:.55rem;top:.35rem;font-size:.6rem;opacity:.55;letter-spacing:.04em;z-index:2}
.holo-bar{position:absolute;left:0;bottom:0;height:2px;width:100%;transform-origin:left;background:linear-gradient(90deg,var(--hc),var(--hc2));animation:holoBar var(--holo-ms,4s) linear forwards;opacity:.85}
@keyframes holoIn{to{opacity:1;transform:none}}
@keyframes holoOut{0%{opacity:1;filter:none}30%{opacity:.8;transform:translateX(-5px) skewX(-3deg)}55%{opacity:.5;transform:translateX(4px) skewX(2deg)}100%{opacity:0;transform:translateY(8px) scale(.97)}}
@keyframes holoScan{to{transform:translateY(3px)}}
@keyframes holoSweep{0%{top:-30%}100%{top:110%}}
@keyframes holoBeam{0%,100%{opacity:.75}50%{opacity:1}}
@keyframes holoRipple{0%{opacity:.8;transform:scale(.55)}100%{opacity:0;transform:scale(1.35)}}
@keyframes holoFloat{0%,100%{transform:translateX(-50%) translateY(0)}50%{transform:translateX(-50%) translateY(-5px)}}
@keyframes holoFlicker{0%{opacity:1}12%{opacity:.82}14%{opacity:1}47%{opacity:.9}49%{opacity:.55}51%{opacity:1}83%{opacity:.88}85%{opacity:1}100%{opacity:1}}
@keyframes holoMat{0%{clip-path:inset(100% 0 0 0);filter:brightness(2.4)}100%{clip-path:inset(0);filter:none}}
@keyframes holoType{from{clip-path:inset(0 100% 0 0)}to{clip-path:inset(0)}}
@keyframes holoBar{to{transform:scaleX(0)}}
@media (max-height:520px){.holo{bottom:calc(var(--sab,0px) + 3.6rem);width:min(calc(100vw - 1.2rem),380px)}.holo-card{min-height:96px;grid-template-columns:84px 1fr}.holo-stage{height:92px}.holo-beam{height:70px;width:60px}.holo-fig{width:54px;height:66px;bottom:16px}.holo-base{width:56px}}
@media (min-width:900px){.holo{left:calc(var(--rail-w,0px) + 1.2rem);transform:none;bottom:1.4rem}}
/* Movimiento reducido: tarjeta estática (la regla global de DUNA ya apaga toda animación), sin partículas, haz ni parpadeo */
@media (prefers-reduced-motion:reduce){.holo-card{opacity:1;transform:none}.holo-fx,.holo-bar,.holo-card::before,.holo-card::after{display:none}.holo-t,.holo-l{clip-path:none}.holo-fig{clip-path:none;filter:none}}
`;
