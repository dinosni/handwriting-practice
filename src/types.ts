export type XY = [number, number]
/** 칸 좌표(0~100). p는 필압 0..1, tilt는 도, t는 ms */
export type Point = { x: number; y: number; p: number; tilt: number; t: number }
export type Stroke = Point[]
export type Level = 'child' | 'teen' | 'general'
