/** The club's shed is too far out of focus to read the labels on the tins.
 * Paint it once into the light probe. The high windows light the shaded faces of the brass. */
export const CLUB_ROOM = `
float panel(vec2 p, vec2 size, float blur) {
  vec2 q = abs(p) - size;
  return 1.0 - smoothstep(-blur,blur,max(q.x,q.y));
}
vec3 seen(vec3 d) {
  vec2 q = abs(d.z)>abs(d.x) ? vec2(d.x*sign(-d.z),d.y) / max(.001,abs(d.z))
                            : vec2(d.z*sign(d.x),d.y) / max(.001,abs(d.x));
  float side = abs(d.z)>abs(d.x) ? sign(d.z) : 2.0*sign(d.x);
  vec3 amber = vec3(1.,.52,.21), blue = vec3(.42,.66,1.);
  vec3 wall = vec3(.028,.022,.018) + vec3(.025,.026,.029) * smoothstep(-.2,.42,q.y);
  float stud = panel(vec2(fract(q.x*2.7)-.5,0.), vec2(.036,1.),.05);
  wall *= 1. - .59*stud;
  /* Three rows of shelves and the ends of the paint tins. */
  for (int i=0; i<3; i++) {
    float shelf = float(i)*.164-.104;
    vec2 s = vec2(q.x+.174,q.y-shelf);
    float bay = panel(s,vec2(.417,.009),.009);
    float x = q.x*16. + side*3.3+float(i)*.84;
    float tin = fract(sin(floor(x)*53.1+float(i)*91.17)*1723.);
    vec2 p = vec2(fract(x)-.5,s.y);
    vec3 paint = mix(blue,amber,tin);
    float can = panel(vec2(p.x*.064,p.y-.055),vec2(.021,.012+tin*.033),.017);
    wall += bay*vec3(.060,.033,.012) + .23*paint*tin*can*panel(s,vec2(.41,.18),.018);
    wall += paint*max(0.,tin-.6)*panel(vec2(p.x*.064,p.y-.05),vec2(.009,.005),.017);
  }
  /* The cold window, divided by the sash. */
  vec2 win = q - vec2(side==1. ? .075 : .405,.232);
  float opening = panel(win,vec2(.187,.25),.024);
  vec2 pane = abs(fract((win+vec2(.18,.235))/vec2(.12,.158))-.5);
  float bars = panel(pane,vec2(.38),.19);
  wall = mix(wall,blue*(.21+1.12*bars)*(.6+.63*smoothstep(.06,.33,q.y)),opening);
  /* A row of tiny lit holes above the bench and the enamel shade reflected in metal. */
  float studX = fract((q.x+.06)*7.)-.5;
  wall += amber * 2.55 * panel(vec2(studX*.14,q.y-.073),vec2(.006),.014)*panel(q+vec2(.302,0.),vec2(.128,.22),.022);
  vec3 ceiling = vec3(.14,.125,.106) + 2.0*blue*pow(max(0.,dot(d,normalize(vec3(.25,.89,-.44)))),9.)
    + vec3(9.0,6.7,3.9)*pow(max(0.,dot(d,normalize(vec3(-.72,.58,-.38)))),54.);
  vec3 room = mix(wall,ceiling,smoothstep(.42,.73,d.y));
  room += vec3(1.35,.96,.55)*pow(max(0.,dot(d,normalize(vec3(.14,.21,1.)))),30.);
  return mix(vec3(.025,.012,.007),room,smoothstep(-.19,.02,d.y));
}`;
