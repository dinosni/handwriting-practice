import { defineConfig } from 'vite'

// 상대 경로로 내보내야 GitHub Pages처럼 하위 주소(…/저장소이름/)에서도 열린다
export default defineConfig({ base: './' })
