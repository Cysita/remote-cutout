// Suggest (never apply) a frame for an upright, high-contrast remote on a
// plain surface. Work on a thumbnail and decline uncertain backgrounds or edges.
const Edges = (() => {
  const geometry = typeof module === 'undefined' ? Geometry : require('./geometry.js');
  function median(values) {
    values.sort((a,b) => a-b);
    return values[Math.floor(values.length / 2)];
  }

  // Fit the middle of each edge, avoiding rounded ends. Reject edges that
  // cannot be explained by a single line with a small pixel residual.
  function fit(data, tolerance) {
    const hits = data.map((x,i) => [i+.5,x]).filter(([,x]) => x !== undefined);
    if (hits.length < 18) return null;
    const rows = hits.slice(Math.floor(hits.length*.21), Math.ceil(hits.length*.79));
    const half = Math.floor(rows.length/2);
    const m = median(rows.slice(0,half).map(([x,y],i) =>
      (rows[i+half][1]-y)/(rows[i+half][0]-x)));
    const b = median(rows.map(([x,y]) => y-m*x));
    const inliers = rows.filter(([x,y]) => Math.abs(y-(m*x+b)) < tolerance);
    if (inliers.length < rows.length*.84 || Math.abs(m) > .45) return null;
    const mean = i => inliers.reduce((sum,p) => sum+p[i],0)/inliers.length;
    const x0=mean(0), y0=mean(1);
    const slope = inliers.reduce((sum,[x,y]) => sum+(x-x0)*(y-y0),0) /
                  inliers.reduce((sum,[x]) => sum+(x-x0)**2,0);
    return [slope,y0-slope*x0];
  }

  function estimate({ width:w, height:h, data }) {
    const border = [];
    for (let x=0; x<w; x++) border.push(4*x,4*((h-1)*w+x));
    for (let y=1; y<h-1; y++) border.push(4*w*y,4*((y+1)*w-1));
    const bg = [0,1,2].map(k => median(border.map(i => data[i+k])));
    const diff = i => Math.max(Math.abs(data[i]-bg[0]), Math.abs(data[i+1]-bg[1]), Math.abs(data[i+2]-bg[2]));
    const spread = border.map(diff).sort((a,b)=>a-b)[Math.floor(border.length*.92)];
    if (spread > 33) return null;
    const threshold = Math.max(42, spread*2.7);
    const left = Array(h).fill(), right = Array(h).fill(), top = Array(w).fill(), bottom = Array(w).fill();
    let count = 0;
    for (let y=0; y<h; y++) {
      for (let x=0; x<w; x++) {
        if (diff(4*(y*w+x)) <= threshold) continue;
        count++;
        left[y] ??= x;
        right[y] = x+1;
        top[x] ??= y;
        bottom[x] = y+1;
      }
    }
    if (count < w*h*.035 || count > w*h*.84) return null;
    const [l,r,t,b] = [left,right,top,bottom].map(d => fit(d,Math.max(1.6,.009*Math.max(w,h))));
    if (!l || !r || !t || !b) return null;
    function cross([m,c],[n,d]) {
      const x = (m*d+c)/(1-m*n);
      return [x/w,(n*x+d)/h];
    }
    const quad = [cross(l,t),cross(r,t),cross(r,b),cross(l,b)];
    if (!geometry.frameOK(quad) || quad.some(p => p.some(v => v < .01 || v > .99))) return null;
    const width = (quad[1][0]+quad[2][0]-quad[0][0]-quad[3][0])*w/2;
    const height = (quad[2][1]+quad[3][1]-quad[0][1]-quad[1][1])*h/2;
    if (height < .32*h || width < .1*w || width > .95*height ||
        count < .62*width*height || count > 1.3*width*height) return null;
    return quad;
  }
  return { estimate };
})();
if (typeof module !== 'undefined') module.exports = Edges;
