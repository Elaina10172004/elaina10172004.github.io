// Reads pictures on the side and sends them back as plain numbers, see `numbers` in gl.js.
onmessage = async ({ data: [i, src] }) => {
  try {
    const b = await createImageBitmap(await (await fetch(src)).blob()), { width, height } = b, x = new OffscreenCanvas(width, height).getContext('2d', { willReadFrequently: true }); x.drawImage(b, 0, 0); b.close();
    const { data } = x.getImageData(0, 0, width, height); postMessage({ i, img: { width, height, data } }, [data.buffer]);
  } catch { postMessage({ i }); }
};
