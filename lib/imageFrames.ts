export type ImageFrame = { id:string; x:number; y:number; width:number; height:number };

// Accept only geometry. Temporary frames must never contain image data or URLs.
export function readFrame(value:unknown): ImageFrame | null {
  if (!value || typeof value !== "object") return null;
  const {id,x,y,width,height} = value as ImageFrame;
  if (typeof id !== "string" || !id || id.length>100 ||
      ![x,y,width,height].every(Number.isFinite) ||
      width<=0 || height<=0 || width>4096 || height>4096) return null;
  return {id,x,y,width,height};
}

export function missingFrames(frames:ImageFrame[], objects:{id:string}[]) {
  const present = new Set(objects.map(o=>o.id));
  return frames.filter(frame=>!present.has(frame.id));
}
