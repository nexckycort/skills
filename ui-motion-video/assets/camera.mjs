// [seconds, pitch, yaw, roll, zoom, focus offset, aperture]
const shots=[[0,0,0,0,1,0,0],[4,0,0,0,1,0,0],[5,6,-4,-2,1.14,-.04,24],[6.5,0,0,0,1,0,0]]
export function cameraAt(t){
 const i=shots.findIndex(row=>row[0]>=t)
 const a=shots[i<0?shots.length-1:Math.max(0,i-1)],b=shots[i]??a
 const u=(t-a[0])/(b[0]-a[0]||1),k=u*u*(3-2*u)
 const [,pitch,yaw,roll,zoom,focus,aperture]=a.map((v,j)=>v+(b[j]-v)*k)
 return {pitch,yaw,roll,zoom,focus,aperture}
}
