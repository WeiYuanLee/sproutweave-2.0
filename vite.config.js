import {defineConfig} from 'vite';
export default defineConfig(({mode})=>({
 base:'./',
 plugins: mode==='playables'?[{name:'playables-sdk-before-game',transformIndexHtml:{order:'pre',handler:html=>html.replace('<head>','<head><script src="https://www.youtube.com/game_api/v1"></script>')}}]:[],
 build:{target:'es2020',rollupOptions:{output:{manualChunks(id){if(id.includes('/three/build/three.core.js'))return 'three-core';if(id.includes('/three/build/three.module.js'))return 'three-renderer'}}}}
}));
