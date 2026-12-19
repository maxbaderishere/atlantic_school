// A picture of the student for the gallery: shrunk and drawn anew as a JPEG before it is sent.
// Drawing it anew also drops what a phone writes into a photo, such as the place it was taken.

/** The longer side of a sent picture, in pixels. */
const MAX_SIDE = 1280;
const QUALITY = 0.85;

/** The file is not a picture the browser can read. */
export class PhotoError extends Error {}

/**
 * @param file A picture the student chose.
 * @returns The picture as base64 of a JPEG.
 * @throws {PhotoError} The browser cannot read it as a picture.
 */
export async function preparePhoto(file: Blob): Promise<string> {
  let image: ImageBitmap;
  try {
    image = await createImageBitmap(file);
  } catch (err) {
    throw new PhotoError("Not a picture", { cause: err });
  }
  const scale = Math.min(1, MAX_SIDE / Math.max(image.width, image.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(image.width * scale));
  canvas.height = Math.max(1, Math.round(image.height * scale));
  const context = canvas.getContext("2d");
  if (!context) {
    throw new PhotoError("The browser cannot draw the picture");
  }
  // A JPEG has no transparency: without a ground see-through parts would turn black
  context.fillStyle = "white";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  image.close();
  const jpeg = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", QUALITY));
  if (!jpeg) {
    throw new PhotoError("The browser cannot save the picture");
  }
  return toBase64(jpeg);
}

function toBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const url = reader.result as string; // data:image/jpeg;base64,...
      resolve(url.slice(url.indexOf(",") + 1));
    };
    reader.onerror = () => reject(new PhotoError("The picture cannot be read", { cause: reader.error }));
    reader.readAsDataURL(blob);
  });
}
