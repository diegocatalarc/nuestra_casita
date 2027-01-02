// El mundo se dobla en el dibujo (curvas y cuestas); la lógica sigue siendo recta. x: hacia los lados, y: hacia abajo.
global uniform vec3 curva;
vec3 doblar(vec3 p, vec3 cam) {
	float d = max(0.0, cam.z - 4.0 - p.z);
	return p + vec3(curva.x, curva.y, 0.0) * d * d;
}
