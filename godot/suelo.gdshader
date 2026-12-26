shader_type spatial;
// Hierba y camino de tierra dibujados según la posición: sin texturas.
render_mode world_vertex_coords, specular_disabled;
#include "res://curva.gdshaderinc"
#include "res://ruido.gdshaderinc"
uniform float ancho = 2.95; // medio ancho del camino (0 = solo hierba)
varying vec3 w;
void vertex() { w = VERTEX; VERTEX = doblar(VERTEX, CAMERA_POSITION_WORLD); }
void fragment() {
	vec2 p = vec2(w.x, mod(w.z, 512.0));
	float a = ruido(p * 0.22), b = ruido(p * 1.3 + 9.0), f = ruido(vec2(p.x * 9.0, p.y * 3.0));
	vec3 g = mix(vec3(0.21, 0.40, 0.09), vec3(0.36, 0.54, 0.13), smoothstep(0.3, 0.7, a * 0.7 + b * 0.3));
	g *= 0.92 + 0.16 * step(0.62, f);
	float borde = ancho + (ruido(vec2(p.y * 0.9, 3.0)) - 0.5) * 0.7 + (f - 0.5) * 0.18;
	float x = abs(w.x);
	vec3 t = mix(vec3(0.56, 0.36, 0.18), vec3(0.72, 0.50, 0.27), smoothstep(0.25, 0.75, ruido(vec2(p.x * 1.1, p.y * 0.5))));
	t *= 1.0 - 0.13 * smoothstep(0.16, 0.04, abs(x - 0.85)); // rodadas entre carriles
	t *= 1.0 - 0.2 * step(0.86, ruido(p * 4.2)) + 0.1 * step(0.9, ruido(p * 5.0 + 31.0)); // chinas
	vec3 c = mix(t, g, step(borde, x));
	c = mix(c, vec3(0.40, 0.29, 0.13), (smoothstep(borde - 0.16, borde, x) - step(borde, x)) * 0.8);
	ALBEDO = pow(c, vec3(0.4545));
	ROUGHNESS = 1.0;
}
