import { Color, SRGBColorSpace } from 'three';

export const SPEC_GLOSS_EXTENSION = 'KHR_materials_pbrSpecularGlossiness';

/**
 * Preview-only bridge for the legacy Sketchfab extension
 * KHR_materials_pbrSpecularGlossiness.
 *
 * three.js removed native spec/gloss support, so a GLB that only ships that
 * extension loads as an untextured white metal material. This loader plugin
 * maps the scan's diffuse texture/factor onto a MeshStandardMaterial and
 * converts glossiness to roughness. The GLB on disk is never modified.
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
      // glTF factors are linear, which is THREE's working color space.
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

    // Scanned food is dielectric: specular factor is ~0 in both materials.
    materialParams.metalness = 0;
    materialParams.roughness = Math.min(Math.max(1 - glossiness, 0.04), 1);

    return Promise.all(pending);
  }
}
