/** An SVG drawn as an image can't fetch anything, so its pictures go inside it. */
export async function packPictures(svg: SVGSVGElement) {
  await Promise.all([...svg.querySelectorAll("image")].map(async node => {
    const url = node.getAttribute("href")!;
    if (url.startsWith("data:")) return;
    const reply = await fetch(url);
    if (!reply.ok) throw new Error(`picture ${reply.status}`);
    const blob = await reply.blob();
    node.setAttribute("href", await new Promise<string>((done, fail) => {
      const reader = new FileReader();
      reader.onload = () => done(reader.result as string);
      reader.onerror = () => fail(reader.error);
      reader.readAsDataURL(blob);
    }));
  }));
}
