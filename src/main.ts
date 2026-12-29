import '@fontsource/gowun-dodum'
// 따라 쓰기 글씨체. 여기서는 선언만 하고, 글꼴 파일은 쓰는 글자만 그때 받는다
import '@fontsource/nanum-myeongjo'
import '@fontsource/nanum-pen-script'
import '@fontsource/nanum-brush-script'
import '@fontsource/gaegu'
import '@fontsource/hi-melody'
import '@fontsource/poor-story'
import '@fontsource/andika'
import '@fontsource/playwrite-us-trad'
import '@fontsource/dancing-script'
import '@fontsource/great-vibes'
import { startApp } from './ui/app.ts'
import './ui/style.css'

startApp(document.querySelector<HTMLElement>('#app')!)
