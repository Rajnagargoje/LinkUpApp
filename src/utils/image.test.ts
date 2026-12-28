import { cloudinaryThumb } from "./image";

describe("cloudinaryThumb", () => {
  it("adds a thumbnail transform to Cloudinary URLs", () => {
    expect(cloudinaryThumb("https://res.cloudinary.com/demo/image/upload/v1/a.jpg", 200, 250))
      .toBe("https://res.cloudinary.com/demo/image/upload/w_200,h_250,c_fill,g_auto,f_auto,q_auto/v1/a.jpg");
  });
  it("passes through other URLs and empty values", () => {
    expect(cloudinaryThumb("https://example.com/a.jpg", 200)).toBe("https://example.com/a.jpg");
    expect(cloudinaryThumb(null, 200)).toBeUndefined();
    expect(cloudinaryThumb("blob:local", 200)).toBe("blob:local");
  });
});
