"use client";

import "maplibre-gl/dist/maplibre-gl.css";
import * as maplibre from "maplibre-gl";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Layer, Map, Marker, NavigationControl, ScaleControl, Source, type LngLatBoundsLike, type MapRef } from "react-map-gl/maplibre";
import { heading, lengthText } from "@/lib/format";
import type { Grid } from "@/lib/grid";
import { bounds } from "@/lib/tiles";
import { pointAt } from "@/lib/track";
import type { Navigation } from "@/hooks/use-navigation";
import { useField } from "@/stores/field";
import { useSettings } from "@/stores/settings";
import { useSteps } from "@/stores/steps";
import { useTiles } from "@/stores/tiles";
import { useView } from "@/stores/view";
import { accuracyData, area, checkpointData, contourData, crumbData, frameBounds, INKS, outsideData, ringData, shelterData, STYLE, trailData, wayData, zoneData } from "./layers";
import { register } from "./protocols";

register();

/** Room around whatever the map is fitted to: buttons above it, and the dock below it on a large screen. */
function room() {
  return window.innerWidth >= 1_024 ? { top: 90, bottom: 120, left: 90, right: 110 } : { top: 66, bottom: 40, left: 44, right: 60 };
}

export default function TopoMap({ grid, navigation, className, onBroken }: { grid: Grid | undefined; navigation: Navigation; className?: string; onBroken: () => void }) {
  const { trail, fix, where, along } = navigation;
  const map = useRef<MapRef>(null);
  const [loaded, setLoaded] = useState(false);
  const [fonts] = useState(() => {
    const read = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(name).split(",")[0]!.trim() || "sans-serif";
    // The library takes the weight from the first name. No font is called that, so the browser goes on to the next one.
    return { sans: ["Bold", read("--font-jakarta")], mono: ["Bold", read("--font-jetbrains")] };
  });
  const vision = useSettings((state) => state.vision);
  const inks = INKS[vision];
  const topo = useTiles((state) => state.shown);
  const simulated = useField((state) => state.source === "simulator");
  const crumbs = useSteps((state) => (simulated ? state.practice : state.real));
  const way = useSteps((state) => state.way);
  const { span, setSpan, probe } = useView();

  const contours = useMemo(() => (grid ? contourData(grid) : null), [grid]);
  const line = useMemo(() => trailData(trail), [trail]);
  const outside = useMemo(() => outsideData(trail), [trail]);
  const points = useMemo(() => checkpointData(trail), [trail]);
  const rings = useMemo(() => ringData(trail), [trail]);
  const steps = useMemo(() => crumbData(crumbs), [crumbs]);
  const back = useMemo(() => wayData(way), [way]);
  const blur = useMemo(() => accuracyData(fix), [fix]);
  const start = useMemo((): LngLatBoundsLike => bounds(trail.track.points), [trail]);
  const spot = probe ? pointAt(trail.track, probe.along) : null;

  const fit = useCallback((animate: boolean) => {
    const view = map.current;
    const now = useView.getState().span;
    const here = useField.getState().fix;
    if (!view || !now) return;
    const duration = animate && !matchMedia("(prefers-reduced-motion: reduce)").matches ? 500 : 0;
    if (now === "me") {
      // At once, because the next position would cut a slow flight short.
      if (here) view.jumpTo({ center: [here.lon, here.lat], zoom: Math.max(view.getZoom(), 15) });
    } else view.fitBounds(now === "trail" ? bounds(trail.track.points) : area(trail), { padding: now === "trail" ? room() : 16, duration, maxZoom: 16 });
  }, [trail]);

  useEffect(() => {
    if (loaded) fit(true);
  }, [loaded, fit, span]);
  useEffect(() => {
    if (!loaded || span !== "me" || !fix) return;
    map.current?.easeTo({ center: [fix.lon, fix.lat], duration: 200 });
  }, [loaded, span, fix]);

  const relief = grid && trail.packId;
  return (
    <div className={className} role="group" aria-label={`Map of ${trail.mountain}, ${trail.route}`}>
      <Map
        ref={map}
        mapLib={maplibre}
        mapStyle={STYLE}
        initialViewState={{ bounds: start, fitBoundsOptions: { padding: room() } }}
        minZoom={8}
        maxZoom={17.5}
        maxPitch={0}
        dragRotate={false}
        touchPitch={false}
        pitchWithRotate={false}
        attributionControl={false}
        fadeDuration={0}
        style={{ position: "absolute", inset: 0, background: "#000" }}
        onLoad={({ target }) => {
          // North stays up. An arrow on this map then always means the same direction as on paper.
          target.touchZoomRotate.disableRotation();
          target.keyboard.disableRotation();
          target.getCanvas().setAttribute("aria-label", `Trail from ${trail.checkpoints[0]!.name}, ${lengthText(trail.track.length)}. Arrow keys move the map, plus and minus zoom`);
          setLoaded(true);
        }}
        onDragStart={() => setSpan(null)}
        onZoomStart={(event) => { if (event.originalEvent && useView.getState().span !== "me") setSpan(null); }}
        onResize={() => fit(false)}
        // A picture that is not on this phone is no fault. Only a map that never came up is.
        onError={() => { if (!map.current) onBroken(); }}
      >
        {relief ? (
          <Source key={`relief-${trail.packId}`} id="relief" type="raster-dem" tiles={[`relief://${trail.packId}/{z}/{x}/{y}`]} encoding="terrarium" tileSize={256} minzoom={7} maxzoom={12} bounds={frameBounds(trail)}>
            <Layer id="relief" beforeId="above-relief" type="hillshade" paint={{ "hillshade-exaggeration": 0.62, "hillshade-shadow-color": inks.shadow, "hillshade-highlight-color": inks.light, "hillshade-accent-color": inks.accent }} />
          </Source>
        ) : null}
        <Source id="outside" type="geojson" data={outside}>
          <Layer id="outside" beforeId="above-relief" type="fill" layout={{ visibility: relief ? "visible" : "none" }} paint={{ "fill-color": inks.canvas, "fill-antialias": false }} />
        </Source>
        {contours ? (
          <Source key={`contours-${trail.packId}`} id="contours" type="geojson" data={contours} tolerance={0.5}>
            <Layer id="contours-thin" beforeId="above-relief" type="line" minzoom={12.2} filter={["!", ["get", "bold"]]} paint={{ "line-color": inks.contour, "line-width": 0.7, "line-opacity": 0.45 }} />
            <Layer id="contours-bold" beforeId="above-relief" type="line" filter={["get", "bold"]} paint={{ "line-color": inks.contour, "line-width": 1.1, "line-opacity": 0.8 }} />
            <Layer id="contours-height" beforeId="above-relief" type="symbol" minzoom={12.5} filter={["get", "bold"]} layout={{ "symbol-placement": "line", "symbol-spacing": 260, "text-field": ["to-string", ["get", "level"]], "text-font": fonts.mono, "text-size": 10.5 }} paint={{ "text-color": inks.muted, "text-halo-color": inks.canvas, "text-halo-width": 1.6 }} />
          </Source>
        ) : null}
        {topo ? (
          <Source key={`topo-${vision}`} id="topo" type="raster" tiles={[`topo://${vision}/{z}/{x}/{y}`]} tileSize={256} minzoom={9} maxzoom={16}>
            <Layer id="topo" beforeId="above-topo" type="raster" paint={{ "raster-fade-duration": 0, "raster-brightness-max": vision === "day" ? 0.86 : 1 }} />
          </Source>
        ) : null}
        {trail.hazard ? (
          <Source id="zones" type="geojson" data={zoneData}>
            <Layer id="zones" beforeId="above-zones" type="fill" paint={{ "fill-color": ["match", ["get", "level"], 3, inks.orange, inks.zone], "fill-opacity": ["match", ["get", "level"], 3, 0.13, 2, 0.07, 0.2], "fill-antialias": false }} />
            <Layer id="zones-edge" beforeId="above-zones" type="line" paint={{ "line-color": ["match", ["get", "level"], 3, inks.orange, inks.zone], "line-width": ["match", ["get", "level"], 3, 2, 1.2], "line-opacity": 0.85 }} />
            <Layer id="zones-name" beforeId="above-trail" type="symbol" layout={{ "symbol-placement": "line", "symbol-spacing": 340, "text-field": ["get", "name"], "text-font": fonts.sans, "text-size": 11.5 }} paint={{ "text-color": inks.ink, "text-halo-color": inks.canvas, "text-halo-width": 2 }} />
          </Source>
        ) : null}
        <Source id="rings" type="geojson" data={rings}>
          <Layer id="rings" beforeId="above-trail" type="line" paint={{ "line-color": inks.orange, "line-width": ["case", ["==", ["get", "km"], 3], 2, 1.4], "line-dasharray": [1, 3], "line-opacity": 0.9 }} layout={{ "line-cap": "round" }} />
          <Layer id="rings-name" beforeId="above-trail" type="symbol" layout={{ "symbol-placement": "line", "symbol-spacing": 420, "text-field": ["get", "name"], "text-font": fonts.sans, "text-size": 11.5 }} paint={{ "text-color": inks.ink, "text-halo-color": inks.canvas, "text-halo-width": 2 }} />
        </Source>
        <Source id="accuracy" type="geojson" data={blur}>
          <Layer id="accuracy" beforeId="above-trail" type="fill" paint={{ "fill-color": where === "off" ? inks.orange : inks.ink, "fill-opacity": 0.16 }} />
        </Source>
        <Source id="trail" type="geojson" data={line}>
          <Layer id="trail-edge" beforeId="above-trail" type="line" layout={{ "line-cap": "round", "line-join": "round" }} paint={{ "line-color": inks.canvas, "line-width": ["interpolate", ["linear"], ["zoom"], 10, 4, 14, 9, 17, 12], "line-opacity": 0.85 }} />
          <Layer id="trail" beforeId="above-trail" type="line" filter={["<", ["get", "steepness"], 2]} layout={{ "line-cap": "round", "line-join": "round" }} paint={{ "line-color": ["match", ["get", "steepness"], 0, inks.gentle, inks.moderate], "line-width": ["interpolate", ["linear"], ["zoom"], 10, 2, 14, 4, 17, 6] }} />
          <Layer id="trail-steep" beforeId="above-trail" type="line" filter={["==", ["get", "steepness"], 2]} layout={{ "line-join": "round" }} paint={{ "line-color": inks.steep, "line-width": ["interpolate", ["linear"], ["zoom"], 10, 2.5, 14, 5, 17, 7], "line-dasharray": [1.1, 0.5] }} />
        </Source>
        <Source id="steps" type="geojson" data={steps}>
          <Layer id="steps" beforeId="above-trail" type="line" layout={{ "line-cap": "round" }} paint={{ "line-color": inks.ink, "line-width": 3, "line-dasharray": [0.01, 2] }} />
        </Source>
        <Source id="way" type="geojson" data={back}>
          <Layer id="way-edge" beforeId="above-trail" type="line" layout={{ "line-cap": "round", "line-join": "round" }} paint={{ "line-color": inks.canvas, "line-width": 10 }} />
          <Layer id="way" beforeId="above-trail" type="line" layout={{ "line-cap": "round", "line-join": "round" }} paint={{ "line-color": inks.ink, "line-width": 5 }} />
        </Source>
        {trail.hazard ? (
          <Source id="shelters" type="geojson" data={shelterData}>
            <Layer id="shelters" type="circle" paint={{ "circle-radius": ["interpolate", ["linear"], ["zoom"], 9, 3, 13, 7], "circle-color": inks.shelter, "circle-stroke-color": inks.canvas, "circle-stroke-width": 1.5 }} />
            <Layer id="shelters-name" type="symbol" minzoom={11.2} layout={{ "text-field": ["get", "name"], "text-font": fonts.sans, "text-size": 12, "text-variable-anchor": ["left", "right", "top", "bottom"], "text-radial-offset": 0.8, "text-max-width": 10 }} paint={{ "text-color": inks.ink, "text-halo-color": inks.canvas, "text-halo-width": 2 }} />
          </Source>
        ) : null}
        <Source id="checkpoints" type="geojson" data={points}>
          <Layer id="checkpoints" type="circle" paint={{ "circle-radius": ["case", ["get", "main"], 5, 3.8], "circle-color": inks.canvas, "circle-stroke-color": inks.ink, "circle-stroke-width": 2.2 }} />
          <Layer id="checkpoints-name" type="symbol" layout={{ "text-field": ["get", "name"], "text-font": fonts.sans, "text-size": 12.5, "text-variable-anchor": ["left", "right", "top", "bottom"], "text-radial-offset": 0.9, "text-justify": "auto", "symbol-sort-key": ["get", "rank"], "text-max-width": 12 }} paint={{ "text-color": inks.ink, "text-halo-color": inks.canvas, "text-halo-width": 2 }} />
        </Source>
        <ScaleControl position="bottom-left" maxWidth={110} />
        <NavigationControl position="top-right" showCompass={false} />
        {spot ? <Marker longitude={spot.lon} latitude={spot.lat}><span className="block size-4 rounded-full border-[3px] border-canvas bg-cyan ring-2 ring-ink" /></Marker> : null}
        {fix && where !== "far" ? (
          <Marker longitude={fix.lon} latitude={fix.lat} style={{ zIndex: 2 }}>
            <svg viewBox="-16 -16 32 32" width="36" height="36" role="img" aria-label={`Your position, ${lengthText(along)} from the start${fix.heading === null ? "" : `, going ${heading(fix.heading)}`}`} className={where === "off" ? "text-orange" : "text-ink"}>
              {fix.heading === null ? <circle r="6.5" fill="currentColor" stroke="var(--canvas)" strokeWidth="2.5" /> : <path transform={`rotate(${fix.heading.toFixed(0)})`} d="M0-13 9 10 0 5.5-9 10Z" fill="currentColor" stroke="var(--canvas)" strokeWidth="2.5" strokeLinejoin="round" />}
            </svg>
          </Marker>
        ) : null}
      </Map>
    </div>
  );
}
