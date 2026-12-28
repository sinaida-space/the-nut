self.onmessage = async ({ data: { source, options } }) => {
  try {
    const bitmap = await createImageBitmap(source, options);
    self.postMessage(bitmap, [bitmap]);
  } catch {
    self.postMessage(null);
  } finally {
    source.close();
  }
};
