export const TRACES = Object.freeze({
  pier: { label: 'Pier turn', prompt: 'One line, three turns. Start at the buoy and finish at the lamp.', points: [[192,360],[360,360],[360,198],[630,198],[630,117]] },
  inlet: { label: 'Inlet walk', prompt: 'Follow the inlet down and back toward the sea. Make the corners before lifting.', points: [[126,144],[360,144],[360,306],[576,306],[576,414],[810,414]] }
});
export const RADIUS = 23;

// Earliest time after minT that the segment enters the closed checkpoint disk.
// Inclusive tangency, zero-length movement, and multiple gates per segment are explicit.
function contact(a,b,c,minT) {
  const x=a.x-c[0], y=a.y-c[1], dx=b.x-a.x, dy=b.y-a.y;
  const q=dx*dx+dy*dy, r=x*dx+y*dy, s=x*x+y*y-RADIUS*RADIUS;
  if (!q) return s<=0 ? minT : null;
  const disc=r*r-q*s;
  if(disc<0) return null;
  const enter=(-r-Math.sqrt(disc))/q, exit=(-r+Math.sqrt(disc))/q;
  const t=Math.max(enter,minT);
  return t<=Math.min(exit,1) ? t : null;
}

export function traceProgress(points, route) {
  if(!points.length) return 0;
  let reached=0;
  for(let i=0;i<points.length && reached<route.length;i++) {
    let lower=0;
    const a=points[Math.max(0,i-1)],b=points[i];
    while(reached<route.length) {
      const t=contact(a,b,route[reached],lower);
      if(t===null) break;
      lower=t;
      reached++;
    }
  }
  return reached;
}
