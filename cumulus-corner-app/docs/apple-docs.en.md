# The Apple documentation we follow

Bản tiếng Việt: [`apple-docs.md`](apple-docs.md). The two versions match section by section; when one changes, change the other in the same commit.

Apple keeps changing things, so read these pages again before touching shaders, the camera or AI models. Afterwards update the date in the last column, and write what changed in the list below. If an Apple page opens without text, add `.md` to the end of its address.

## Pages to read

| Page | Tells us | Last read |
|---|---|---|
| [App Transport Security](https://developer.apple.com/documentation/bundleresources/information-property-list/nsapptransportsecurity) and [local networking](https://developer.apple.com/documentation/bundleresources/information-property-list/nsapptransportsecurity/nsallowslocalnetworking) | when a plain `http` address is allowed | 25/12/2026 |
| [Local network privacy, TN3179](https://developer.apple.com/documentation/technotes/tn3179-understanding-local-network-privacy) | when macOS asks before the app reaches the shop server | 27/12/2026 |
| [Network framework](https://developer.apple.com/documentation/network), [the sample that joins two devices directly](https://developer.apple.com/documentation/network/building-a-custom-peer-to-peer-protocol), [the sample for an iPad and another device on the local network](https://developer.apple.com/documentation/visionos/connecting-ipados-and-visionos-apps-over-the-local-network) and [a shared key for TLS](<https://developer.apple.com/documentation/security/sec_protocol_options_add_pre_shared_key(_:_:_:)>) | how the iPad in the booth finds and joins the Mac | 27/12/2026 |
| [Network calls](https://developer.apple.com/documentation/foundation/urlsessionconfiguration/ephemeral), [their headers](https://developer.apple.com/documentation/foundation/nsurlrequest) and [answers made up for tests](https://developer.apple.com/documentation/foundation/urlprotocol) | nothing kept on disk, which headers the system keeps for itself | 25/12/2026 |
| [Drawing a QR code](https://developer.apple.com/documentation/coreimage/cifilter-swift.class/qrcodegenerator()) and [reading one](https://developer.apple.com/documentation/vision/detectbarcodesrequest) | the four levels of repair, the new Swift way to read | 25/12/2026 |
| [Opening and turning a photo](https://developer.apple.com/documentation/imageio/kcgimagesourcecreatethumbnailfromimagealways) | a full size JPEG that stands upright | 25/12/2026 |
| [Secure random numbers](https://developer.apple.com/documentation/swift/systemrandomnumbergenerator) | for the code of a visit | 25/12/2026 |
| [Xcode build settings](https://developer.apple.com/documentation/xcode/build-settings-reference) | an `Info.plist` file next to the generated one | 25/12/2026 |
| [macOS release notes](https://developer.apple.com/documentation/macos-release-notes) | fixed bugs, open bugs, things going away | 25/12/2026: 27, 27.2, 27.3 |
| [Xcode release notes](https://developer.apple.com/documentation/xcode-release-notes/xcode-27-release-notes) | shader compiler, measuring tools | 25/12/2026: 27, 27.2 |
| [Shader language book](https://developer.apple.com/metal/Metal-Shading-Language-Specification.pdf) | section 1.3 lists what is new | 25/12/2026, version 4.1 of 4/6/2026 |
| [AI models in Metal](https://developer.apple.com/documentation/metal/machine-learning-passes) | background removal inside the drawing chain | 25/12/2026 |
| [Sample that runs a model](https://developer.apple.com/documentation/metal/running-a-machine-learning-model-on-the-gpu-timeline) | the steps in code | 25/12/2026 |
| [AI math inside a shader](https://developer.apple.com/documentation/metal/running-inline-ml-operations-in-a-shader-with-metal-4) | small networks for light and color matching | 25/12/2026 |
| [Core AI](https://developer.apple.com/documentation/coreai) | the new way to run models | 25/12/2026 |
| [WWDC26 session 359](https://developer.apple.com/videos/play/wwdc2026/359/) | real-time drawing with AI | 25/12/2026 |
| [WWDC26 session 330](https://developer.apple.com/videos/play/wwdc2026/330/) | writing our own AI math for the GPU | 25/12/2026 |
| [Tech Talk 111432](https://developer.apple.com/videos/play/tech-talks/111432/) | the AI accelerators of M5 | 25/12/2026 |
| [Cutting people out with Vision](https://developer.apple.com/documentation/vision/generatepersonsegmentationrequest) | the three levels, the new Swift way to call it | 25/12/2026 |
| [Enlarging with MetalFX](https://developer.apple.com/documentation/metalfx/mtl4fxspatialscaler) | up to 5K inside the Metal 4 chain | 25/12/2026 |
| [Metal 4 sample](https://developer.apple.com/documentation/metal/drawing-a-triangle-with-metal-4) | how a picture gets onto the screen | 25/12/2026 |
| [The GPU clock](https://developer.apple.com/documentation/metal/mtl4counterheap) | timing every stage of one picture | 25/12/2026 |
| [Taking photos](https://developer.apple.com/documentation/avfoundation/avcapturephotooutput) | asking for a sharp photo instead of a video picture | 25/12/2026 |
| [The largest photo size](https://developer.apple.com/documentation/avfoundation/avcapturephotooutput/maxphotodimensions) | must be set before the camera starts | 25/12/2026 |
| [How much a photo is squeezed](https://developer.apple.com/documentation/avfoundation/avcapturephotosettings/init(format:)) | ask for little compression, because the photo is printed | 25/12/2026 |
| [An iPhone as the camera of a Mac app](https://developer.apple.com/documentation/avfoundation/supporting-continuity-camera-in-your-macos-app) and [WWDC22 session 10018](https://developer.apple.com/videos/play/wwdc2022/10018/) | finding the iPhone, 12MP photos | 25/12/2026 |
| [WWDC26 session 304](https://developer.apple.com/videos/play/wwdc2026/304/) | high resolution photos; this session is about iPhone apps | 25/12/2026 |
| [What an iPhone needs to be a Mac's camera](https://support.apple.com/102546) | cable, account, locked screen | 25/12/2026 |
| [Cutting out every person with Vision](https://developer.apple.com/documentation/vision/generatepersoninstancemaskrequest) | whether it gives a better edge | 26/12/2026 |
| [Apple's own edge filter](https://developer.apple.com/documentation/metalperformanceshaders/mpsimageguidedfilter) | whether it fits into the Metal 4 command chain | 26/12/2026 |
| [The core of Metal 4](https://developer.apple.com/documentation/metal/understanding-the-metal-4-core-api) | many steps in one go | 26/12/2026 |
| [What each GPU can do](https://developer.apple.com/metal/Metal-Feature-Set-Tables.pdf) | which kinds of pictures can be read and written | 26/12/2026, version of 23/10/2026 |
| [Core Video's read-only picture](https://developer.apple.com/documentation/corevideo/cvreadonlypixelbuffer) and [Vision's answer](https://developer.apple.com/documentation/vision/pixelbufferobservation) | how long a mask can be kept | 26/12/2026 |
| [Core Image drawing into picture memory](https://developer.apple.com/documentation/coreimage/cicontext) and [the way that does not wait](https://developer.apple.com/documentation/coreimage/cirenderdestination) | turning a photo into the camera's color format | 26/12/2026 |
| [The color format written on a camera picture](https://developer.apple.com/documentation/corevideo/image-buffer-ycbcr-matrix-constants) | which color standard a picture follows | 26/12/2026 |
| [The pixels of a drawing layer](https://developer.apple.com/documentation/quartzcore/cametallayer/drawablesize) | how sharp the mirror is | 26/12/2026 |
| [Finding eyes, eyebrows and lips](https://developer.apple.com/documentation/vision/detectfacelandmarksrequest) and [the points it gives](https://developer.apple.com/documentation/vision/faceobservation/landmarks2d) | what must stay sharp when skin is smoothed | 27/12/2026 |
| [Finding shoulders, elbows and wrists](https://developer.apple.com/documentation/vision/detecthumanbodyposerequest) and [the points it gives](https://developer.apple.com/documentation/vision/humanbodyposeobservation) | how well customers copy a pose | 27/12/2026 |
| [Making pictures from code](https://developer.apple.com/documentation/imageplayground/imagecreator) | whether macOS can draw characters for us | 27/12/2026 |
| [Core AI in an app](https://developer.apple.com/documentation/coreai/integrating-on-device-ai-models-in-your-app-with-core-ai), [loading a model](https://developer.apple.com/documentation/coreai/managing-model-specialization-and-caching) and [preparing it beforehand](https://developer.apple.com/documentation/coreai/compiling-core-ai-models-ahead-of-time) | what an AI model of our own would need | 27/12/2026 |
| [Writing a video](<https://developer.apple.com/documentation/avfoundation/avassetwriter>), [handing it the pictures](<https://developer.apple.com/documentation/avfoundation/avassetwriter/inputpixelbufferreceiver(for:pixelbufferattributes:)>) and [the CVMutablePixelBuffer to draw on](<https://developer.apple.com/documentation/corevideo/cvmutablepixelbuffer>) | what writes the fast film | 27/12/2026 |

## True at the time of reading

- **The shader language is at 4.1**, together with macOS 27. New: reading several pixels at once, safe reads past the edge, more number types for AI models.
- **Our shader engine states version 4.1** in `ShaderCompiler.swift`, so a new Xcode still compiles shaders the same way. Moving to a newer version means changing that one place.
- **Vision remembers the picture before** to keep edges calm, so every camera needs its own request; they are not shared.
- **MetalFX has a Metal 4 version** that runs in the same command chain as our shaders.
- **macOS 27 fixed** a bug where reading at a picture's edge gave zero. Older systems still have it.
- **An AI model in the Metal 4 command chain** must be a Core ML package of the `mlprogram` kind, converted with `metal-package-builder`. The system chooses between GPU and Neural Engine.
- **Core AI** takes the older Metal command queue. No document was found that says it takes the Metal 4 queue.
- **Since M5** every GPU core has an AI accelerator. Core ML, MPSGraph and MetalFX use it by themselves. Our own shaders only use it through tensor operations. The documentation does not say whether a model in the Metal 4 command chain uses it by itself, so it must be measured.

- **Taking a photo is not the same as using a video picture.** Since macOS 13 a Mac app can ask an iPhone for photos up to 12MP, while the mirror picture is at most 1920 × 1440. The app asks for the largest size the camera has, and must ask before the camera starts.
- **An iPhone as the camera** needs the same Apple Account as the Mac, with two-factor authentication. The iPhone must be locked and still; unlocking it or answering a call stops the picture. It works with or without a cable.
- **Vision's mask** is much smaller than the camera picture. The page does not say how small; measured on an Air M4 with a 1552 × 1552 picture, fast gives 192 × 256, balanced 512 × 384 and accurate 2016 × 1512. It gives no advice for the edge of hair either.
- **The built-in edge filter** (`MPSImageGuidedFilter`) only takes the older Metal command buffer, so this step is our own, in `Live.metal`. The page does not say how large the small pictures should be when a photo has more pixels than the mirror; ours stay as large as for the mirror, so both get the same edge.
- **An argument table of Metal 4** is read at the moment a command is written, so one table serves many steps in a row. When a step reads what the one before it wrote, we must place the barrier ourselves.
- **32-bit pictures** can be read and written on every M chip, but smooth reading is not certain on M1 and M2, so we only read single pixels.

- **One `CIContext` works for many threads**, and Apple says not to make many. The app has one, to turn a photo into the camera's own color format. The page does not say whether it follows the format written on the picture, so `CameraPictureTests` checks it with red and blue.
- **The pixels of a drawing layer** are its size times the scale of the screen. The app lays everything out at one size and then enlarges it to fit the window, so that enlargement has to be multiplied in, or the mirror is blurred.
- **The fast level of the new request (`GeneratePersonSegmentationRequest`) returns random numbers on GitHub's virtual Mac**, for every picture, on the GPU and on the CPU. The balanced and accurate levels, the two the booth uses, are right, and so is the fast level of the old `VNGeneratePersonSegmentationRequest`. That virtual Mac has no Neural Engine. On a MacBook Air M4 the fast level passes the test, six runs out of six. Printed and looked at on 26/12/2026; no page says so.
- **Vision on macOS 27.3 sometimes crashes by itself** when two requests for people start at the same moment. No page says so; it showed when the tests ran over and over. The app lets these requests take turns, see `Turns.swift`. Try again on a new macOS.
- **Finding points in a face and finding a pose need a Neural Engine.** GitHub's virtual Mac has none, so both requests fail there at once; every Mac in a shop has one. The tests ask [Core ML's list of compute devices](https://developer.apple.com/documentation/coreml/mlcomputedevice/allcomputedevices) before they run. Page read and errors seen on 27/12/2026; the pages of the two requests do not mention it.
- **Vision's face points** are counted inside the box of the face, from the bottom left. `pointsInImageCoordinates` turns them into places in the picture. The page says nothing about speed or drawn faces: measured on an Air M4, a picture without a face takes about 6 ms, and a simple drawn face is not found.
- **Apple's `ImageCreator` is deprecated since macOS 27.0**, so an app can no longer rely on macOS to draw characters or scenes without somebody at the screen.
- **An AI model of our own** has to be a `.aimodel` file for Core AI. The first start on a Mac prepares it for that chip and can take long. Building one into an Xcode app needs the Metal Toolchain, a separate download. The PO put this off on 27/12/2026; nothing was downloaded.
- **Writing a video in Swift has a new way since macOS 26**: `inputPixelBufferReceiver` takes every picture with `await append` and waits by itself when the writer is behind, so nobody has to ask whether it is ready. The pictures are `CVReadOnlyPixelBuffer`, which cannot be changed once handed over. The older way (`AVAssetWriterInputPixelBufferAdaptor`) is not used in this app.

- **Turning off a window's close and minimize buttons** is done with [`windowDismissBehavior(.disabled)`](<https://developer.apple.com/documentation/swiftui/view/windowdismissbehavior(_:)>) and `windowMinimizeBehavior(.disabled)` on the window's content, since macOS 15. The booth app uses them for both windows, because closing the big one stops the camera and the clocks. The panel window is unlocked again once an iPad is paired. Read on 27/12/2026.
- **A plain `http` address in the shop** needs the key `NSAllowsLocalNetworking`: since macOS 14 the system also blocks numbers like `192.168.1.10` without it. Addresses on the internet still need `https`. Xcode has no build setting for this key, so it is in `CumulusCorner-Info.plist`; everything else is still generated.
- **macOS 15 and later ask once** before an app reaches other machines in the local network. A call made before the answer can fail, so the app simply tries again. Calls to the same Mac are not asked about.
- **Apple keeps the header `Authorization` for itself** and says it may ignore what an app sets. The gateway needs it, so `NetworkTests` sends one real call and looks at what arrives. If that test fails one day, the contract needs another header.
- **The old QR reader `CIDetector`** is replaced by Vision. The app only draws codes; Vision reads them back in the tests.
- **Apple's new way to write network code (`NetworkConnection`, since macOS 26)** takes certificates only, not a key two devices share. The new sample signs its own certificates with an outside library and says not to ship that. So the iPad and the Mac use the older `NWConnection` with a shared key, as in the sample that joins two devices directly. Once the new way takes a shared key, change it; only two files in `BoothLink/Wire/` are touched.
- **For the iPad to find the Mac**, the Info of both apps has to name the services under `NSBonjourServices` and explain the use of the local network. The iPad simulator does not ask for that permission, so the permission has to be tried on a real iPad.

## Not read or not clear

- Which photo size the PO's iPhone really gives the app must be tried on a real Mac. Session 304 describes 24MP and 48MP photos for apps running on the iPhone and does not mention Mac apps.
- `GeneratePersonInstanceMaskRequest` says nothing about video or speed; not measured.
- Loading a Metal package while the app runs: WWDC25 shows it, while the documentation page says Xcode compiles it beforehand. Someone reported on Apple's forum that loading fails; that page could not be opened. It must be tried on a real Mac.
- The booth app opening in the background without its windows: fixed for now with `ApplePersistenceIgnoreState`, a key no Apple page was found for. The way Apple documents is [`restorationBehavior(.disabled)`](https://developer.apple.com/documentation/swiftui/scenerestorationbehavior). Next time the booth app is touched, switch to it and try again on a real Mac.
