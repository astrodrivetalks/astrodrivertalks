/**
 * Makes a square JPEG from a picture: the centre of it, at most `size` pixels wide. Keeps uploads small whatever the
 * phone's camera produces, and leaves out hidden details such as where the picture was taken.
 */
export async function squarePhoto(file: File, size = 640): Promise<File> {
  const image = await createImageBitmap(file).catch(() => null); // applies the camera's rotation
  if (!image) throw new Error('This file can’t be opened as a picture. Choose a JPG, PNG or WebP image.');
  const side = Math.min(image.width, image.height);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = Math.min(size, side);
  const c = canvas.getContext('2d')!;
  c.fillStyle = '#fff'; // JPEG has no transparency
  c.fillRect(0, 0, canvas.width, canvas.height);
  c.imageSmoothingQuality = 'high';
  c.drawImage(image, (image.width - side) / 2, (image.height - side) / 2, side, side, 0, 0, canvas.width, canvas.height);
  image.close();
  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/jpeg', 0.88));
  if (!blob) throw new Error('The picture could not be prepared. Try another one.');
  return new File([blob], 'photo.jpg', { type: 'image/jpeg' });
}
