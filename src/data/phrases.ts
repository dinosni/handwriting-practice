export type PhraseLevel = 'word' | 'sentence' | 'passage'
export type Phrase = { id: string; level: PhraseLevel; theme: string; text: string }

/** 문구모음.md의 한글 문구. 출처와 원문 대조 표시는 그 문서에 있다. */
export const PHRASES: Phrase[] = [
  { id: 'K001', level: 'word', theme: '속담·명언', text: '티끌 모아 태산' },
  { id: 'K002', level: 'sentence', theme: '속담·명언', text: '천 리 길도 한 걸음부터' },
  { id: 'K003', level: 'sentence', theme: '속담·명언', text: '가는 말이 고와야 오는 말이 곱다' },
  { id: 'K004', level: 'passage', theme: '속담·명언', text: '낮말은 새가 듣고 밤말은 쥐가 듣는다. 세 살 버릇 여든까지 간다. 구슬이 서 말이라도 꿰어야 보배다.' },
  { id: 'K005', level: 'word', theme: '문학', text: '별 하나에 사랑' },
  { id: 'K006', level: 'sentence', theme: '문학', text: '죽는 날까지 하늘을 우러러 한 점 부끄럼이 없기를' },
  { id: 'K007', level: 'sentence', theme: '문학', text: '내 고장 칠월은 청포도가 익어 가는 시절' },
  { id: 'K008', level: 'sentence', theme: '문학', text: '산에는 꽃 피네 꽃이 피네 갈 봄 여름 없이 꽃이 피네' },
  { id: 'K009', level: 'sentence', theme: '문학', text: '님은 갔습니다. 아아, 사랑하는 나의 님은 갔습니다.' },
  { id: 'K010', level: 'passage', theme: '문학', text: '엄마야 누나야 강변 살자 뜰에는 반짝는 금모래빛 뒷문 밖에는 갈잎의 노래 엄마야 누나야 강변 살자' },
  { id: 'K011', level: 'passage', theme: '문학', text: '산허리는 온통 메밀밭이어서 피기 시작한 꽃이 소금을 뿌린 듯이 흐붓한 달빛에 숨이 막힐 지경이다.' },
  { id: 'K012', level: 'word', theme: '연설', text: '높은 문화의 힘' },
  { id: 'K013', level: 'sentence', theme: '연설', text: '나는 우리나라가 세계에서 가장 아름다운 나라가 되기를 원한다.' },
  { id: 'K014', level: 'passage', theme: '연설', text: '가장 부강한 나라가 되기를 원하는 것은 아니다. 오직 한없이 가지고 싶은 것은 높은 문화의 힘이다.' },
  { id: 'K015', level: 'word', theme: '일상', text: '아침 햇살' },
  { id: 'K016', level: 'sentence', theme: '일상', text: '오늘은 바람이 시원해서 천천히 걸었다.' },
  { id: 'K017', level: 'passage', theme: '일상', text: '저녁을 먹고 동네를 한 바퀴 돌았다. 골목 끝 빵집에서 고소한 냄새가 났다. 내일 아침에 먹을 식빵을 하나 샀다.' },
  { id: 'K018', level: 'word', theme: '학교', text: '우리 교실' },
  { id: 'K019', level: 'sentence', theme: '학교', text: '모르는 것은 손을 들고 물어봅니다.' },
  { id: 'K020', level: 'passage', theme: '학교', text: '점심시간에 친구와 운동장에서 놀았습니다. 공이 담장 밖으로 넘어가 함께 찾으러 갔습니다. 찾고 나서 한참을 웃었습니다.' },
  { id: 'K021', level: 'word', theme: '편지', text: '고맙습니다' },
  { id: 'K022', level: 'sentence', theme: '편지', text: '늘 건강하시고 평안하시기를 바랍니다.' },
  { id: 'K023', level: 'passage', theme: '편지', text: '선생님께. 그동안 잘 지내셨는지요. 가르쳐 주신 덕분에 저는 잘 지내고 있습니다. 곧 찾아뵙겠습니다.' },
  { id: 'K024', level: 'word', theme: '업무', text: '회의 일정' },
  { id: 'K025', level: 'sentence', theme: '업무', text: '자료는 금요일 오전까지 공유 부탁드립니다.' },
  { id: 'K026', level: 'passage', theme: '업무', text: '회의 결과를 정리해 드립니다. 일정은 다음 주로 옮기고, 담당자는 그대로 유지합니다. 궁금한 점은 말씀해 주세요.' },
]
