import { Color, SRGBColorSpace } from 'three';

export const SPEC_GLOSS_EXTENSION = 'KHR_materials_pbrSpecularGlossiness';

/**
 * Bridge for the legacy Sketchfab extension KHR_materials_pbrSpecularGlossiness.
 *
 * The verified Souvlaki platter GLB only ships the spec/gloss material model,
 * which three.js no longer supports natively. Without this plugin the GLB
 * loads as an untextured white metal. This maps the scan's diffuse texture and
 * factor onto a MeshStandardMaterial and converts glossiness to roughness.
 * The asset on disk is never modified.
 */
export class SpecGlossExtension {
  constructor(parser) {
    this.parser = parser;
    this.name = SPEC_GLOSS_EXTENSION;
  }

  extendMaterialParams(materialIndex, materialParams) {
    const materialDef = this.parser.json?.materials?.[materialIndex];
    const specGloss = materialDef?.extensions?.[SPEC_GLOSS_EXTENSION];

    if (!specGloss) return Promise.resolve();

    const pending = [];

    materialParams.color = new Color(1, 1, 1);
    materialParams.opacity = 1;

    if (Array.isArray(specGloss.diffuseFactor)) {
      const [r, g, b, a = 1] = specGloss.diffuseFactor;
      // glTF factors are linear, which is three.js' working color space.
      materialParams.color.setRGB(r, g, b);
      materialParams.opacity = a;
    }

    if (specGloss.diffuseTexture) {
      pending.push(
        this.parser.assignTexture(materialParams, 'map', specGloss.diffuseTexture, SRGBColorSpace),
      );
    }

    const glossiness =
      typeof specGloss.glossinessFactor === 'number' ? specGloss.glossinessFactor : 1;

    // Scanned food is dielectric; the source specular factor is ~0.
    materialParams.metalness = 0;
    materialParams.roughness = Math.min(Math.max(1 - glossiness, 0.04), 1);

    return Promise.all(pending);
  }
}
