import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { useTexture } from '@react-three/drei'
import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useState, useRef } from 'react'
import { CanvasTexture, Color, LinearFilter, Vector2, Vector3, Vector4 } from 'three'
import astronautImage from '../assets/space/Astro.png'
import milkyWayImage from '../assets/space/Background.jpeg'
import cloudsImage from '../assets/space/Clouds.png'
import cloudsOverlayImage from '../assets/space/CloudsOverlay.png'
import hackerIcon from '../assets/logos/Hacker.png'
import { siteContent } from '../content/siteContent'
import { TerminalText } from './TerminalHeading'

// From the supplied ASCII artwork, ordered from sparse to dense.
const glyphs = ' .:-=+*#%@'
const matrixGlyphs = '01AZKXRTSVY23456789'
const atlasGlyphs = glyphs + matrixGlyphs
const cellWidth = 6
const cellHeight = 10
const trailLength = 12
const trailLifetime = 520
const rippleLifetime = 1250
const maxRipples = 4
const matrixWaveDuration = 1320

function createGlyphAtlas() {
  const canvas = document.createElement('canvas')
  canvas.width = atlasGlyphs.length * cellWidth * 4
  canvas.height = cellHeight * 4
  const context = canvas.getContext('2d')
  context.scale(4, 4)
  context.font = 'bold 10px monospace'
  context.textAlign = 'center'
  context.textBaseline = 'middle'
  context.fillStyle = 'white'
  Array.from(atlasGlyphs).forEach((glyph, index) => {
    context.fillText(glyph, (index + 0.5) * cellWidth, cellHeight / 2)
  })

  const atlas = new CanvasTexture(canvas)
  atlas.minFilter = LinearFilter
  atlas.magFilter = LinearFilter
  atlas.generateMipmaps = false
  return atlas
}

function ParallaxLayer({
  image,
  atlas,
  originalViewRef,
  ink,
  hackerMode,
  reducedMotion,
  stars = false,
  suitDetail = false,
  matchCloudColor = false,
  basePosition,
  planeHeight,
  depthSpeed,
  horizontalDrift = 0,
  scale = [1, 1, 1],
  cover = false,
  floatAmplitude = 0,
  floatSpeed = 0.6,
  progressLimit = 0.8,
  progressMultiplier = 1,
}) {
  const original = useTexture(image)
  const asciiUniformsRef = useRef(null)
  const imageAspect = original.image.width / original.image.height

  const renderAscii = useCallback((shader) => {
    const uniforms = {
      asciiAtlas: { value: atlas },
      revealCenter: { value: new Vector2() },
      revealTrail: { value: Array.from({ length: trailLength }, () => new Vector3()) },
      revealRadius: { value: 0 },
      activeRipples: { value: Array.from({ length: maxRipples }, () => new Vector4()) },
      rippleCount: { value: 0 },
      asciiPixelRatio: { value: 1 },
      asciiInk: { value: new Color(ink) },
      asciiTime: { value: 0 },
      asciiViewport: { value: new Vector2(1, 1) },
      asciiStars: { value: stars },
      asciiImageAspect: { value: imageAspect },
      asciiSuitDetail: { value: suitDetail },
      asciiMatchCloudColor: { value: matchCloudColor },
      hackerMode: { value: false },
      matrixTime: { value: 0 },
      matrixWave: { value: new Vector3(0, 0, 1) },
    }
    asciiUniformsRef.current = uniforms
    Object.assign(shader.uniforms, uniforms)
    shader.fragmentShader = `
      uniform sampler2D asciiAtlas;
      uniform vec2 revealCenter;
      uniform vec3 revealTrail[${trailLength}];
      uniform float revealRadius;
      uniform vec4 activeRipples[${maxRipples}];
      uniform int rippleCount;
      uniform float asciiPixelRatio;
      uniform vec3 asciiInk;
      uniform float asciiTime;
      uniform vec2 asciiViewport;
      uniform bool asciiStars;
      uniform float asciiImageAspect;
      uniform bool asciiSuitDetail;
      uniform bool asciiMatchCloudColor;
      uniform bool hackerMode;
      uniform float matrixTime;
      uniform vec3 matrixWave;
    ` + shader.fragmentShader.replace('#include <map_fragment>', `
      {
        // Sample each layer on the same screen-space grid, regardless of its scale.
        vec2 cellSize = vec2(${cellWidth}.0, ${cellHeight}.0) * asciiPixelRatio;
        vec2 gridPosition = gl_FragCoord.xy / cellSize;
        vec2 gridCell = floor(gridPosition);
        vec2 cell = fract(gridPosition);
        vec2 cellCenter = (gridCell + 0.5) * cellSize;
        vec2 offset = (0.5 - cell) * cellSize;
        vec2 dx = dFdx(vMapUv);
        vec2 dy = dFdy(vMapUv);
        vec2 uv = vMapUv + dx * offset.x + dy * offset.y;
        if (asciiStars) {
          uv -= dy * asciiPixelRatio * min(asciiViewport.y * 0.10, 85.0);
          uv = (uv - 0.5) * 1.22 + 0.5;
          dx *= 1.22;
          dy *= 1.22;
        }
        vec2 sampleUv = uv;
        if (asciiStars) {
          // Let the inner galaxy turn a little more than the surrounding sky.
          vec2 center = vec2(0.5);
          vec2 aspect = vec2(asciiImageAspect, 1.0);
          vec2 relative = (uv - center) * aspect;
          float radialWeight = 1.0 - smoothstep(0.08, 0.62, length(relative));
          float drift = sin(asciiTime * 0.11) * radialWeight;
          float angle = drift * 0.045;
          float c = cos(angle);
          float s = sin(angle);
          sampleUv = center + (mat2(c, s, -s, c) * relative) * (1.0 + drift * 0.012) / aspect;
        }
        if (asciiMatchCloudColor) {
          // Move the cloud shading a few pixels beneath the fixed character grid.
          float swell = sin(uv.x * 16.0 - asciiTime * 0.42 + uv.y * 3.0);
          sampleUv += dy * (swell * 3.5 * asciiPixelRatio);
        }
        vec4 source = textureGrad(map, sampleUv, dx * cellSize.x, dy * cellSize.y);
        if (asciiStars && (any(lessThan(uv, vec2(0.0))) || any(greaterThan(uv, vec2(1.0))))) {
          source = vec4(0.0, 0.0, 0.0, 1.0);
        }
        vec3 lumaWeights = vec3(0.2126, 0.7152, 0.0722);
        float luma = dot(source.rgb, lumaWeights);
        float density = pow(clamp(luma, 0.0, 1.0), 0.42);
        if (asciiStars) {
          // Let faint sky texture fall away while keeping the bright galactic band.
          density *= smoothstep(0.12, 0.36, density);
        }
        vec3 inkColor = asciiInk;
        if (asciiSuitDetail) {
          // Pull out visor trim and suit seams that would otherwise average into a cell.
          vec2 stepX = dx * cellSize.x;
          vec2 stepY = dy * cellSize.y;
          vec3 horizontal = textureGrad(map, uv + stepX * 0.35, stepX, stepY).rgb
                          - textureGrad(map, uv - stepX * 0.35, stepX, stepY).rgb;
          vec3 vertical = textureGrad(map, uv + stepY * 0.35, stepX, stepY).rgb
                        - textureGrad(map, uv - stepY * 0.35, stepX, stepY).rgb;
          float edge = max(abs(dot(horizontal, lumaWeights)), abs(dot(vertical, lumaWeights)));
          density = clamp(density + min(edge * 0.75, 0.23), 0.0, 1.0);
          inkColor = mix(vec3(0.24, 0.53, 0.78), asciiInk, smoothstep(0.15, 0.68, density));
          // Use the source hue on the colored ring and keep neutral suit details readable.
          float peak = max(source.r, max(source.g, source.b));
          float low = min(source.r, min(source.g, source.b));
          float chroma = (peak - low) / max(peak, 0.001);
          vec3 sourceInk = source.rgb / max(peak, 0.001);
          inkColor = mix(inkColor, sourceInk, smoothstep(0.10, 0.42, chroma) * smoothstep(0.01, 0.12, peak));
        } else {
          // Borrow color from the original artwork while keeping the glyphs legible.
          inkColor *= mix(vec3(1.0), 0.55 + 0.45 * source.rgb / max(luma, 0.025), 0.55);
        }
        float glyph = floor(density * ${glyphs.length - 1}.0 + 0.5);
        float brightness = 0.35 + density * 0.65;
        if (asciiMatchCloudColor) {
          inkColor = source.rgb;
          brightness = 1.0;
        }
        if (asciiStars && density < 0.26) {
          float seed = fract(sin(dot(gridCell, vec2(127.1, 311.7))) * 43758.5453);
          if (seed > 0.994) {
            float phase = fract(seed * 913.7);
            float twinkle = 0.5 + 0.5 * sin(asciiTime * (0.9 + phase * 1.2) + phase * 6.283);
            glyph = phase > 0.78 ? 6.0 : 1.0;
            inkColor = mix(vec3(0.40, 0.67, 1.0), vec3(1.0, 0.78, 0.52), phase);
            brightness = mix(0.16, 1.0, twinkle * twinkle);
          }
        }
        if (asciiStars) {
          // One short pass per cycle, with a different height and direction each time.
          float cycle = floor(asciiTime / 8.0);
          float flight = (mod(asciiTime, 8.0) - 2.0) / 1.15;
          if (flight >= 0.0 && flight < 1.0) {
            vec2 grid = asciiViewport / vec2(${cellWidth}.0, ${cellHeight}.0);
            float direction = mod(cycle, 2.0) < 1.0 ? 1.0 : -1.0;
            float heightSeed = fract(sin(cycle * 23.73 + 1.0) * 43758.5453);
            vec2 start = vec2(direction > 0.0 ? -2.0 : grid.x + 2.0,
                              grid.y * (0.65 + 0.28 * heightSeed));
            vec2 travel = vec2(direction * (grid.x + 18.0), -grid.y * 0.26);
            vec2 heading = normalize(travel);
            vec2 delta = start + travel * flight - (gridCell + 0.5);
            float tail = dot(delta, heading);
            float crossTrack = abs(dot(delta, vec2(-heading.y, heading.x)));
            if (tail >= -0.65 && tail < 14.0 && crossTrack < 0.65) {
              glyph = tail < 1.1 ? 6.0 : (tail < 7.0 ? 3.0 : 1.0);
              inkColor = mix(vec3(0.34, 0.62, 1.0), vec3(0.86, 0.96, 1.0),
                             1.0 - smoothstep(0.0, 10.0, tail));
              brightness = (1.0 - smoothstep(1.0, 14.0, tail))
                           * (1.0 - smoothstep(0.88, 1.0, flight));
            }
          }
        }
        bool matrixCell = hackerMode;
        float matrixEdge = 0.0;
        float matrixWake = 0.0;
        float matrixEcho = 0.0;
        if (matrixWave.z < 1.0) {
          vec2 viewportPixels = asciiViewport * asciiPixelRatio;
          vec2 farCorner = max(matrixWave.xy, viewportPixels - matrixWave.xy);
          float reach = length(farCorner) + 105.0 * asciiPixelRatio;
          float radius = reach * (1.0 - pow(1.0 - matrixWave.z, 1.35));
          float distanceFromOrigin = distance(cellCenter, matrixWave.xy) / asciiPixelRatio;
          float distanceFromWave = distanceFromOrigin - radius / asciiPixelRatio;
          matrixCell = distanceFromWave <= 0.0 ? hackerMode : !hackerMode;
          float ignition = smoothstep(0.0, 0.04, matrixWave.z)
                         * (1.0 - smoothstep(0.04, 0.17, matrixWave.z));
          float core = 1.0 - smoothstep(2.0, 13.0, abs(distanceFromWave));
          float halo = 1.0 - smoothstep(7.0, 40.0, abs(distanceFromWave));
          matrixEdge = max((core * 0.9 + halo * 0.1) * smoothstep(0.0, 0.025, matrixWave.z),
                           ignition * (1.0 - smoothstep(0.0, 32.0, distanceFromOrigin)));
          matrixWake = (1.0 - smoothstep(0.0, 96.0, -distanceFromWave)) * step(distanceFromWave, 0.0);
          matrixEcho = (1.0 - smoothstep(3.0, 11.0, abs(distanceFromWave + 43.0))) * 0.52;
        }

        vec3 backing = vec3(0.004, 0.008, 0.015);
        if (matrixCell) {
          float columnSeed = fract(sin(gridCell.x * 127.1) * 43758.5453);
          float fallTick = floor(matrixTime * mix(5.0, 13.0, columnSeed));
          float stream = mod(gridCell.y + fallTick + columnSeed * 79.0, 51.0);
          float rain = (1.0 - smoothstep(0.0, 16.0, stream)) * step(0.52 - matrixWake * 0.30, columnSeed);
          float shape = density * source.a;
          float characterSeed = fract(sin(dot(gridCell + vec2(0.0, fallTick), vec2(12.9898, 78.233))) * 43758.5453);

          backing = vec3(0.001, 0.008, 0.002);
          inkColor = mix(vec3(0.014, 0.36, 0.075), vec3(0.45, 1.0, 0.56), density);
          brightness = max(brightness, rain * (asciiStars ? 0.64 : 0.92));
          if ((asciiStars && rain > 0.16) || (shape > 0.22 && rain > 0.28)) {
            glyph = ${glyphs.length}.0 + floor(characterSeed * ${matrixGlyphs.length}.0);
            float highlight = smoothstep(0.78, 1.0, rain);
            inkColor = mix(inkColor, vec3(0.44, 1.0, 0.18), highlight);
            if (asciiStars && shape < 0.24) brightness = rain * 0.54;
          }
        }
        float waveGlow = max(matrixEdge, matrixEcho);
        if (waveGlow > 0.0) {
          inkColor = mix(inkColor, vec3(0.55, 1.0, 0.29), waveGlow);
          backing += vec3(0.013, 0.19, 0.036) * waveGlow;
          brightness = max(brightness, waveGlow);
          if (matrixEdge > 0.48) {
            float spark = fract(sin(dot(gridCell, vec2(41.7, 93.1))) * 43758.5453);
            if (spark > 0.55) glyph = ${glyphs.length}.0 + floor(spark * ${matrixGlyphs.length}.0);
          }
        }
        vec2 atlasUv = vec2((glyph + clamp(cell.x, 0.025, 0.975)) / ${atlasGlyphs.length}.0, cell.y);
        float stroke = texture2D(asciiAtlas, atlasUv).a;
        // Dark backing retains the silhouette and keeps rear glyphs from bleeding through.
        diffuseColor.rgb = mix(backing, inkColor * brightness, stroke);
        diffuseColor.a *= source.a;
        if (!matrixCell && waveGlow == 0.0 && (revealRadius > 0.0 || rippleCount > 0)) {
          float reveal = 0.0;
          if (revealRadius > 0.0) {
            reveal = 1.0 - smoothstep(0.55, 1.0, distance(cellCenter, revealCenter) / revealRadius);
            for (int i = 0; i < ${trailLength}; i++) {
              vec3 samplePoint = revealTrail[i];
              float radius = asciiPixelRatio * mix(10.0, 35.0, samplePoint.z);
              float stamp = 1.0 - smoothstep(0.3, 1.0, distance(cellCenter, samplePoint.xy) / radius);
              reveal = max(reveal, stamp * sqrt(samplePoint.z));
            }
          }
          for (int i = 0; i < ${maxRipples}; i++) {
            if (i >= rippleCount) break;
            vec4 ripple = activeRipples[i];
            vec2 fromImpact = abs(cellCenter - ripple.xy) / asciiPixelRatio;
            float distanceFromImpact = max(fromImpact.x, fromImpact.y) + 0.4 * min(fromImpact.x, fromImpact.y);
            vec2 impact = ripple.xy / asciiPixelRatio;
            vec2 farCorner = max(impact, asciiViewport - impact);
            float reach = max(farCorner.x, farCorner.y) + 0.4 * min(farCorner.x, farCorner.y);
            float progress = ripple.z;
            float rippleScale = ripple.w;
            float band = mix(76.0, 20.0, smoothstep(0.05, 0.95, progress)) * rippleScale;
            float edge = 9.0 * rippleScale;
            float travel = reach + 20.0 * rippleScale + 4.0 * edge;
            float crest = 32.0 + floor(progress * travel / 6.0) * 6.0 - distanceFromImpact;
            // Let the full-strength band clear the farthest corner before the echo exits.
            if (crest >= 0.0 && crest < band) reveal = 1.0;
            if ((crest >= -edge && crest < 0.0) || (crest >= band && crest < band + edge)) {
              reveal = max(reveal, 0.60);
            }
            if (crest >= band + 2.0 * edge && crest < band + 3.0 * edge) reveal = max(reveal, 0.30);
          }
          reveal = floor(reveal * 5.0 + 0.5) / 5.0;
          if (reveal > 0.0) {
            vec2 photoUv = uv - dx * offset.x - dy * offset.y;
            vec4 photo = textureGrad(map, photoUv, dx, dy);
            if (asciiStars && (any(lessThan(photoUv, vec2(0.0))) || any(greaterThan(photoUv, vec2(1.0))))) {
              photo = vec4(0.0, 0.0, 0.0, 1.0);
            }
            float alpha = mix(diffuseColor.a, photo.a, reveal);
            vec3 rgb = mix(diffuseColor.rgb * diffuseColor.a, photo.rgb * photo.a, reveal);
            diffuseColor = vec4(rgb / max(alpha, 0.00001), alpha);
          }
        }
      }
    `)
  }, [atlas, imageAspect, ink, matchCloudColor, stars, suitDetail])
  const meshRef = useRef(null)
  const viewport = useThree((state) => state.viewport)
  const screenAspect = viewport.width / viewport.height

  let width
  let height

  if (cover) {
    if (imageAspect > screenAspect) {
      height = viewport.height
      width = height * imageAspect
    } else {
      width = viewport.width
      height = width / imageAspect
    }
  } else {
    height = planeHeight
    width = imageAspect * planeHeight
  }

  const [baseX, baseY, baseZ = 0] = basePosition

  useFrame((state) => {
    if (!meshRef.current) return

    const elapsed = state.clock.elapsedTime
    const uniforms = asciiUniformsRef.current
    if (uniforms) {
      const dpr = state.gl.getPixelRatio()
      const { pointer, trail, ripples, matrixWave } = originalViewRef.current
      const now = performance.now()
      uniforms.asciiPixelRatio.value = dpr
      // Read the wave target and timing together across all three canvases.
      uniforms.hackerMode.value = matrixWave?.target ?? hackerMode
      uniforms.matrixTime.value = reducedMotion ? 0 : elapsed
      if (matrixWave && !reducedMotion) {
        uniforms.matrixWave.value.set(
          matrixWave.x * dpr,
          (state.size.height - matrixWave.y) * dpr,
          Math.min(1, (now - matrixWave.time) / matrixWaveDuration),
        )
      }
      let rippleCount = 0
      for (const ripple of ripples) {
        const progress = (now - ripple.time) / rippleLifetime
        if (progress >= 1) continue
        uniforms.activeRipples.value[rippleCount].set(
          ripple.x * dpr,
          (state.size.height - ripple.y) * dpr,
          progress,
          ripple.scale,
        )
        rippleCount += 1
      }
      uniforms.rippleCount.value = rippleCount
      if (pointer) {
        uniforms.revealCenter.value.set(pointer.x * dpr, (state.size.height - pointer.y) * dpr)
        uniforms.revealTrail.value.forEach((point, index) => {
          const sample = trail[index]
          if (sample) {
            const strength = Math.max(0, 1 - (now - sample.time) / trailLifetime)
            point.set(sample.x * dpr, (state.size.height - sample.y) * dpr, strength)
          } else {
            point.z = 0
          }
        })
        uniforms.revealRadius.value = 34 * dpr
      } else {
        uniforms.revealRadius.value = 0
      }
      uniforms.asciiTime.value = elapsed
      uniforms.asciiViewport.value.set(state.size.width, state.size.height)
    }

    const progress =
      Math.min(window.scrollY / window.innerHeight, progressLimit) * progressMultiplier
    const floatOffset =
      floatAmplitude === 0 ? 0 : Math.sin(elapsed * floatSpeed) * floatAmplitude

    meshRef.current.position.x = baseX + progress * horizontalDrift
    meshRef.current.position.y = baseY + progress * depthSpeed + floatOffset
  })

  return (
    <mesh ref={meshRef} position={[baseX, baseY, baseZ]} scale={scale}>
      <planeGeometry args={[width, height]} />
      <meshBasicMaterial
        map={original}
        onBeforeCompile={renderAscii}
        transparent
        toneMapped={false}
      />
    </mesh>
  )
}

const home = siteContent.home
const typingCadence = 16 / (0.9 * 0.95 * 0.95)
const typingStartDelay = 1000
const nameTypingCadence = 34
const blurbTypingCadence = 12
const getTypingCadence = (index) => {
  if (index === 1) return nameTypingCadence
  if (index === 5) return blurbTypingCadence
  return typingCadence
}
const typingLines = [
  '$ whoami',
  home.name,
  home.title,
  '$ cat about.txt',
  home.blurbLabel,
  home.blurbText,
].map((text, index, lines) => {
  const firstLine = index >= 3 ? 3 : 0
  const start = lines.slice(firstLine, index).reduce(
    (total, line, lineIndex) => total + line.length * getTypingCadence(firstLine + lineIndex) + 130,
    typingStartDelay,
  )
  return { text, start, cadence: getTypingCadence(index) }
})
const typingEnd = Math.max(...typingLines.map(({ text, start, cadence }) => start + text.length * cadence))

function TerminalLine({ index, elapsed }) {
  const { text, start, cadence } = typingLines[index]
  const count = Math.max(0, Math.floor((elapsed - start) / cadence))
  return <TerminalText text={text} count={count} active={elapsed >= start} />
}

function HomeTerminalBar({ path }) {
  return (
    <div className="home-terminal-bar" aria-hidden="true">
      <span className="home-terminal-lights"><i /><i /><i /></span>
      <span>{path}</span>
    </div>
  )
}

const HeroArtwork = memo(function HeroArtwork({ atlas, hackerMode, reducedMotion, originalViewRef, isMobile }) {
  return (
    <>
      <Canvas
        gl={{ alpha: false }}
        dpr={[1, 2]}
        style={{
          width: '100%',
          height: '100%',
          position: 'absolute',
          inset: 0,
          zIndex: 0,
        }}
      >
        <color attach="background" args={['black']} />

        <ParallaxLayer
          image={milkyWayImage}
          atlas={atlas}
          hackerMode={hackerMode}
          reducedMotion={reducedMotion}
          originalViewRef={originalViewRef}
          ink="#a89ee0"
          stars
          basePosition={[0, 0, 0]}
          depthSpeed={0.35}
          cover
        />
        <ParallaxLayer
          image={cloudsImage}
          atlas={atlas}
          hackerMode={hackerMode}
          reducedMotion={reducedMotion}
          originalViewRef={originalViewRef}
          ink="#769fc5"
          matchCloudColor
          basePosition={[0, -0.15, 0.1]}
          planeHeight={11}
          depthSpeed={0.8}
          horizontalDrift={0.15}
        />
      </Canvas>

      <Canvas
        gl={{ alpha: true }}
        dpr={[1, 2]}
        style={{
          width: '100%',
          height: '100%',
          position: 'absolute',
          inset: 0,
          zIndex: 5,
          pointerEvents: 'none',
        }}
      >
        <ParallaxLayer
          image={astronautImage}
          atlas={atlas}
          hackerMode={hackerMode}
          reducedMotion={reducedMotion}
          originalViewRef={originalViewRef}
          ink="#eef5ff"
          suitDetail
          basePosition={[0, 0, 0.2]}
          planeHeight={6}
          depthSpeed={1.35}
          horizontalDrift={0.3}
          scale={isMobile ? [0.65, 0.65, 0.65] : [1.3, 1.3, 1.3]}
          floatAmplitude={0.18}
          floatSpeed={0.7}
        />
      </Canvas>

      <Canvas
        gl={{ alpha: true }}
        dpr={[1, 2]}
        style={{
          width: '100%',
          height: '100%',
          position: 'absolute',
          inset: 0,
          zIndex: 7,
          pointerEvents: 'none',
        }}
      >
        <ParallaxLayer
          image={cloudsOverlayImage}
          atlas={atlas}
          hackerMode={hackerMode}
          reducedMotion={reducedMotion}
          originalViewRef={originalViewRef}
          ink="#9aafd8"
          matchCloudColor
          basePosition={[3, -2, 0.3]}
          planeHeight={11}
          depthSpeed={1.8}
          horizontalDrift={0.45}
          scale={[1.5, 1.5, 1.5]}
          progressLimit={1}
          progressMultiplier={1.22}
        />
      </Canvas>
    </>
  )
})

export default function Home({ hackerMode, onToggleHackerMode }) {
  const [typingElapsed, setTypingElapsed] = useState(() =>
    window.matchMedia('(prefers-reduced-motion: reduce)').matches ? typingEnd : 0
  )
  const [scrollProgress, setScrollProgress] = useState(0)
  const [isMobile, setIsMobile] = useState(() => window.innerWidth <= 768)
  const [reducedMotion] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  const previousHackerMode = useRef(hackerMode)
  const frameRef = useRef(0)

  useLayoutEffect(() => {
    const wasHackerMode = previousHackerMode.current
    previousHackerMode.current = hackerMode
    if (wasHackerMode === hackerMode || reducedMotion) return

    const labels = document.querySelectorAll(
      '#home :is(.home-terminal-bar, .home-terminal-command, .home-name, .home-subtitle, .home-blurb-label, .home-blurb-text, .site-nav-link, .hacker-mode-label)',
    )
    const previousFont = wasHackerMode
      ? '"Lucida Console", Monaco, "Courier New", monospace'
      : 'ui-monospace, Consolas, monospace'
    const glitchLabels = Array.from(labels, (label, index) => {
      const { color, fontFamily } = window.getComputedStyle(label)
      const input = label.querySelector('.terminal-typing-visible') ?? label
      const text = input.textContent.trim()
      const animation = label.animate([
        { fontFamily: previousFont, color, transform: 'none', offset: 0 },
        { color: '#f1ffe9', transform: 'translate(-8px, 2px) skewX(-12deg)', textShadow: '6px 0 #08ff65, -4px 0 #4acccc', offset: 0.15 },
        { fontFamily: previousFont, color: '#29ff65', transform: 'translate(7px, -3px) skewX(9deg)', clipPath: 'inset(12% 0 24% 0)', offset: 0.32 },
        { fontFamily, color: '#deffb6', transform: 'translate(-5px, 2px) skewX(-7deg)', textShadow: '-5px 0 #02cc4d, 3px 0 #65f7ce', clipPath: 'inset(0)', offset: 0.49 },
        { fontFamily, color: '#69fa75', transform: 'translate(4px, -1px)', textShadow: '3px 0 #218b42', offset: 0.65 },
        { fontFamily, color, transform: 'none', offset: 1 },
      ], { duration: 640, delay: (index % 3) * 28, easing: 'steps(2, end)', fill: 'backwards' })
      return { label, text, animation }
    })
    let tick = 0
    const scramble = () => {
      for (const { label, text } of glitchLabels) {
        label.dataset.glitchText = text.replace(/[a-z0-9]/gi, (character, index) =>
          (index + tick) % 7 < 5 - tick
            ? matrixGlyphs[(index * 11 + tick * 7) % matrixGlyphs.length]
            : character,
        )
      }
      tick += 1
    }
    const clearScramble = () => {
      glitchLabels.forEach(({ label }) => { delete label.dataset.glitchText })
    }
    scramble()
    const timer = window.setInterval(scramble, 76)
    const end = window.setTimeout(() => {
      window.clearInterval(timer)
      clearScramble()
    }, 390)
    return () => {
      window.clearInterval(timer)
      window.clearTimeout(end)
      clearScramble()
      glitchLabels.forEach(({ animation }) => animation.cancel())
    }
  }, [hackerMode, reducedMotion])

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let timer
    const delay = window.setTimeout(() => {
      const startedAt = performance.now() - typingStartDelay
      timer = window.setInterval(() => {
        const elapsed = Math.min(performance.now() - startedAt, typingEnd)
        setTypingElapsed(elapsed)
        if (elapsed === typingEnd) window.clearInterval(timer)
      }, 16)
    }, typingStartDelay)
    return () => {
      window.clearTimeout(delay)
      window.clearInterval(timer)
    }
  }, [])
  const originalViewRef = useRef({ pointer: null, trail: [], ripples: [], matrixWave: null })
  const sceneRef = useRef(null)
  const toggleHackerMode = (event) => {
    const now = performance.now()
    const reveal = originalViewRef.current
    if (!reducedMotion && reveal.matrixWave && now - reveal.matrixWave.time < matrixWaveDuration) return

    const scene = sceneRef.current.getBoundingClientRect()
    const icon = event.currentTarget.querySelector('img').getBoundingClientRect()
    const usePointerPosition = event.detail > 0
    reveal.matrixWave = {
      x: (usePointerPosition ? event.clientX : icon.left + icon.width / 2) - scene.left,
      y: (usePointerPosition ? event.clientY : icon.top + icon.height / 2) - scene.top,
      time: now,
      target: !hackerMode,
    }
    onToggleHackerMode()
  }
  const updateReveal = (event) => {
    if (event.pointerType === 'touch') return
    const bounds = event.currentTarget.getBoundingClientRect()
    const reveal = originalViewRef.current
    const pointer = { x: event.clientX - bounds.left, y: event.clientY - bounds.top }
    reveal.pointer = pointer
    const last = reveal.trail[0]
    if (!last || Math.hypot(pointer.x - last.x, pointer.y - last.y) >= 24) {
      reveal.trail.unshift({ ...pointer, time: performance.now() })
      if (reveal.trail.length > trailLength) reveal.trail.pop()
    }
  }
  const clearReveal = () => {
    originalViewRef.current.pointer = null
    originalViewRef.current.trail = []
  }
  const startRipple = (event) => {
    if (!event.isPrimary || event.button !== 0) return
    const bounds = event.currentTarget.getBoundingClientRect()
    if (event.pointerType === 'touch') clearReveal()
    const now = performance.now()
    const reveal = originalViewRef.current
    reveal.ripples = reveal.ripples.filter((ripple) => now - ripple.time < rippleLifetime)
    if (reveal.ripples.length >= maxRipples) return
    reveal.ripples.push({
      x: event.clientX - bounds.left,
      y: event.clientY - bounds.top,
      time: now,
      scale: event.pointerType === 'touch' ? 0.7 : 1,
    })
  }
  const atlas = useMemo(() => createGlyphAtlas(), [])
  useEffect(() => () => atlas.dispose(), [atlas])

  useEffect(() => {
    const updateLayout = () => {
      frameRef.current = 0
      setScrollProgress(Math.min(window.scrollY / window.innerHeight, 0.92))
    }

    const handleScroll = () => {
      if (frameRef.current) {
        return
      }

      frameRef.current = window.requestAnimationFrame(updateLayout)
    }

    const handleResize = () => {
      setIsMobile(window.innerWidth <= 768)
      handleScroll()
    }

    updateLayout()
    window.addEventListener('scroll', handleScroll, { passive: true })
    window.addEventListener('resize', handleResize)

    return () => {
      if (frameRef.current) {
        window.cancelAnimationFrame(frameRef.current)
      }

      window.removeEventListener('scroll', handleScroll)
      window.removeEventListener('resize', handleResize)
    }
  }, [])

  return (
    <section className="home-scene">
      <div
        className="home-scene-sticky"
        ref={sceneRef}
        onPointerEnter={updateReveal}
        onPointerMove={updateReveal}
        onPointerUp={startRipple}
        onPointerLeave={clearReveal}
        onPointerCancel={clearReveal}
      >
        <button
          type="button"
          className="hacker-mode-toggle"
          aria-label={hackerMode ? 'Blue Pill?' : 'Red Pill?'}
          aria-pressed={hackerMode}
          onClick={toggleHackerMode}
          onPointerUp={(event) => event.stopPropagation()}
        >
          <span className="hacker-mode-label" aria-hidden="true">
            {hackerMode ? 'Blue Pill?' : 'Red Pill?'}
          </span>
          <img className="hacker-mode-icon" src={hackerIcon} alt="" />
        </button>

        <HeroArtwork
          atlas={atlas}
          hackerMode={hackerMode}
          reducedMotion={reducedMotion}
          originalViewRef={originalViewRef}
          isMobile={isMobile}
        />

        <div className="home-copy-overlay" style={{ zIndex: 8 }}>
          <div
            className="home-title-group"
            style={{
              transform: `translate3d(${scrollProgress * 34}px, ${scrollProgress * 64}px, 0)`,
            }}
          >
            <HomeTerminalBar path="~/portfolio" />
            <div className="home-terminal-body">
              <div className="home-terminal-command" aria-hidden="true"><TerminalLine index={0} elapsed={typingElapsed} /></div>
              <h1 className="home-name"><TerminalLine index={1} elapsed={typingElapsed} /></h1>
              <p className="home-subtitle"><TerminalLine index={2} elapsed={typingElapsed} /></p>
            </div>
          </div>
        </div>

        <div className="home-copy-overlay" style={{ zIndex: 8 }}>
          <div
            className="home-blurb-group"
            style={{
              transform: `translate3d(${-scrollProgress * 26}px, ${scrollProgress * 42}px, 0)`,
            }}
          >
            <HomeTerminalBar path="~/portfolio/about" />
            <div className="home-terminal-body">
              <div className="home-terminal-command" aria-hidden="true"><TerminalLine index={3} elapsed={typingElapsed} /></div>
              <p className="home-blurb-label"><TerminalLine index={4} elapsed={typingElapsed} /></p>
              <p className="home-blurb-text"><TerminalLine index={5} elapsed={typingElapsed} /></p>
            </div>
          </div>
        </div>

        <div className="fade" />
      </div>
    </section>
  )
}
