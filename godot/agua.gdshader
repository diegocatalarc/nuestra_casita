shader_type spatial;
render_mode world_vertex_coords, unshaded;
#include "res://curva.gdshaderinc"
#include "res://ruido.gdshaderinc"
uniform float medio = 5.2;
varying vec3 w;
void vertex() { w = VERTEX; VERTEX = doblar(VERTEX, CAMERA_POSITION_WORLD); }
void fragment() {
	float z = mod(w.z, 512.0), t = TIME;
	float a = ruido(vec2(w.x * 0.5 + sin(t * 0.3), z * 0.16 + t * 0.5)), b = ruido(vec2(w.x * 1.5 + 4.0, z * 0.32 + t * 0.9));
	float lejos = smoothstep(8.0, 60.0, CAMERA_POSITION_WORLD.z - w.z);
	vec3 c = mix(vec3(0.28, 0.58, 0.68), vec3(0.42, 0.72, 0.77), smoothstep(0.35, 0.65, a));
	c = mix(c, vec3(1.0, 0.76, 0.60), lejos * 0.62 + 0.10); // refleja la tarde
	c = mix(c, vec3(0.99, 0.95, 0.88), smoothstep(0.035, 0.0, abs(b - 0.5)) * 0.55 * step(0.45, a));
	float x = abs(w.x) + (ruido(vec2(z * 0.7, t * 0.4)) - 0.5) * 0.5;
	c = mix(c, vec3(0.93, 0.93, 0.88), smoothstep(medio + 0.45, medio + 0.6, x) * 0.85);
	ALBEDO = c;
	FOG = vec4(0.0);
}
