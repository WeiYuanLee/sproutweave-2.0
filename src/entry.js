import {cloud,playablesBuild} from './platform.js';
async function boot(){
 // The loading panel is visible before the SDK's first-frame signal.
 await Promise.race([new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))),new Promise(resolve=>setTimeout(resolve,100))]);
 if(playablesBuild&&!cloud.active){document.querySelector('#loadingScreen').textContent='Open this build inside YouTube Playables.';return;}
 await cloud.prepare();
 await import('./main.js');
}
boot().catch(error=>{console.error('Game failed to start',error);const splash=document.querySelector('#loadingScreen');if(splash)splash.textContent='無法載入遊戲 / Unable to load game. Please retry.'});
