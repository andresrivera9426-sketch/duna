var l=null;function o(n,t){if(l&&l.owner!==n){let e=l;l=null;try{e.stop?.(n)}catch{}}l={owner:n,stop:t}}function r(n){l?.owner===n&&(l=null)}var c=()=>l?.owner||null;export{o as a,r as b,c};
