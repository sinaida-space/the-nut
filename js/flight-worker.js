// Each block stores its byte planes in order, as differences modulo 256.
function unpack(bytes, meta) {
  const packed = new Uint8Array(bytes), raw = new Uint8Array(packed.length);
  const restore = ([offset, count], stride) => {
    let c = offset, byte = 0;
    for (let plane = 0; plane < stride; plane++) {
      for (let i = offset + plane, end = i + count * stride; i < end; i += stride) {
        byte = (byte + packed[c++]) & 255; raw[i] = byte;
      }
    }
  };
  for (const m of Object.values(meta.meshes)) { restore(m.vertices, 16); restore(m.index, 4); }
  restore(meta.twigs, 32); restore(meta.limbs, 32);
  return raw.buffer;
}

self.onmessage = ({ data: { packed, meta } }) => {
  const bin = unpack(packed, meta);
  self.postMessage(bin, [bin]);
};
