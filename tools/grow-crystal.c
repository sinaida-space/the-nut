// A snow crystal grown cell by cell on a hexagonal lattice, after Gravner and Griffeath (2008): vapour diffuses, freezes at the edge, attaches, melts back a little.
// First the air is poor and a plate grows with flat sides. At a set size the air changes, and every corner runs out into branches.
// cc -O3 -ffast-math -o grow grow.c ; ./grow out.raw R plate rho beta alpha theta kappa mu gamma rho2 beta2 alpha2 theta2 kappa2 mu2 gamma2
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <math.h>
int main(int c_, char **v) {
  int R = atoi(v[2]), plate = atoi(v[3]), N = 2 * R + 3, n = N * N; float p[14]; for (int i = 0; i < 14; i++) p[i] = atof(v[4 + i]);
  float *d = malloc(4 * n), *e = malloc(4 * n), *b = calloc(n, 4), *c = calloc(n, 4), *when = calloc(n, 4); unsigned char *a = calloc(n, 1), *in = calloc(n, 1), *add = calloc(n, 1);
  int o = R + 1, J[6] = { 1, -1, N, -N, N - 1, 1 - N };
  for (int y = 0; y < N; y++) for (int x = 0; x < N; x++) { int q = x - o, r = y - o, i = y * N + x; d[i] = p[0]; in[i] = abs(q) <= R && abs(r) <= R && abs(q + r) <= R; }
  int m = o * N + o; a[m] = 1; c[m] = 1; d[m] = 0; int far = 0, turned = 0, t = 0, *lo = malloc(4 * N), *hi = malloc(4 * N);
  for (int y = 0; y < N; y++) { lo[y] = N; hi[y] = -1; for (int x = 0; x < N; x++) if (in[y * N + x]) { if (x < lo[y]) lo[y] = x; hi[y] = x; } }
  float *k = p;
  float wet = p[0];
  for (t = 1; t < 60000 && far < R * 0.93; t++) {
    for (int y = 1; y < N - 1; y++) for (int i = y * N + lo[y], z = y * N + hi[y]; i <= z; i++) {
      float s = d[i], h = d[i]; for (int j = 0; j < 6; j++) { int g = i + J[j]; s += !in[g] ? wet : a[g] ? h : d[g]; } e[i] = a[i] ? 0 : s / 7; }
    { float *w = d; d = e; e = w; }
    float beta = k[1], alpha = k[2], theta = k[3], kappa = k[4], mu = k[5], gamma = k[6]; int reach = far + 3; memset(add, 0, n);
    for (int y = o - reach; y <= o + reach; y++) { if (y < 1 || y >= N - 1) continue; for (int x = o - reach; x <= o + reach; x++) { if (x < 1 || x >= N - 1) continue; int i = y * N + x; if (a[i] || !in[i]) continue;
      int s = 0; float near = d[i]; for (int j = 0; j < 6; j++) { s += a[i + J[j]]; near += d[i + J[j]]; } if (!s) continue;
      b[i] += (1 - kappa) * d[i]; c[i] += kappa * d[i]; d[i] = 0;
      if (s <= 2 ? b[i] >= beta : s == 3 ? (b[i] >= 1 || (near < theta && b[i] >= alpha)) : 1) add[i] = 1; else { d[i] += mu * b[i] + gamma * c[i]; b[i] *= 1 - mu; c[i] *= 1 - gamma; } } }
    for (int y = o - reach; y <= o + reach; y++) { if (y < 1 || y >= N - 1) continue; for (int x = o - reach; x <= o + reach; x++) { int i = y * N + x; if (x < 1 || x >= N - 1 || !add[i]) continue; a[i] = 1; c[i] += b[i]; b[i] = 0; d[i] = 0; when[i] = t; int q = abs(x - o), r = abs(y - o), s = abs(x + y - 2 * o); int g = q > r ? q : r; if (s > g) g = s; if (g > far) far = g; } }
    if (!turned && far >= plate) { turned = t; k = p + 7; wet = p[7]; for (int i = 0; i < n; i++) if (!a[i]) d[i] *= p[7] / p[0]; }
  }
  fprintf(stderr, "%s steps %d turned %d far %d\n", v[1], t, turned, far);
  // straight coordinates: arrival (steps) and mass
  int S = 2 * R; float *out = malloc(8 * S * S);
  for (int y = 0; y < S; y++) for (int x = 0; x < S; x++) { float Y = (y - R + .5f) / .8660254f, X = x - R + .5f - Y / 2, fx = X + o, fy = Y + o; int ix = floor(fx), iy = floor(fy); fx -= ix; fy -= iy; float T = 0, M = 0;
    if (ix > 0 && iy > 0 && ix < N - 1 && iy < N - 1) for (int j = 0; j < 4; j++) { int g = (iy + (j >> 1)) * N + ix + (j & 1); float w = ((j & 1) ? fx : 1 - fx) * ((j >> 1) ? fy : 1 - fy); T += w * (a[g] ? when[g] : t * 1.03f); M += w * (a[g] ? c[g] : 0); } else T = t * 1.03f;
    out[2 * (y * S + x)] = T; out[2 * (y * S + x) + 1] = M; }
  FILE *f = fopen(v[1], "wb"); int head[4] = { S, t, turned, far }; fwrite(head, 4, 4, f); fwrite(out, 8, S * S, f); return 0;
}
