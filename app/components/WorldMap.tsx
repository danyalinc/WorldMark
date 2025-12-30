"use client";

import { supabase } from "../lib/supabaseClient";
import { useMemo, useState } from "react";
import {
  MapContainer,
  TileLayer,
  Marker,
  Popup,
  useMapEvents,
} from "react-leaflet";
import L from "leaflet";

type PostPin = {
  id: string;
  lat: number;
  lng: number;
  text?: string;
};

function fixLeafletMarkerIcons() {
  const iconRetinaUrl =
    "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png";
  const iconUrl = "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png";
  const shadowUrl =
    "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png";

  const defaultIcon = L.icon({
    iconRetinaUrl,
    iconUrl,
    shadowUrl,
    iconSize: [25, 41],
    iconAnchor: [12, 41],
    popupAnchor: [1, -34],
    shadowSize: [41, 41],
  });

  L.Marker.prototype.options.icon = defaultIcon;
}

function ClickToStartPost(props: {
  onClickMap: (lat: number, lng: number) => void;
}) {
  useMapEvents({
    click(e) {
      props.onClickMap(e.latlng.lat, e.latlng.lng);
    },
  });

  return null;
}

function Modal(props: {
  isOpen: boolean;
  title: string;
  children: React.ReactNode;
  onClose: () => void;
}) {
  if (!props.isOpen) return null;

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(0,0,0,0.6)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 16,
        zIndex: 9999,
      }}
      onClick={props.onClose}
    >
      <div
        style={{
          width: "min(520px, 100%)",
          background: "#0b0f14",
          border: "1px solid rgba(255,255,255,0.12)",
          borderRadius: 14,
          padding: 16,
          color: "white",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          style={{ display: "flex", justifyContent: "space-between", gap: 12 }}
        >
          <div style={{ fontWeight: 800, fontSize: 16 }}>{props.title}</div>
          <button
            onClick={props.onClose}
            style={{
              background: "transparent",
              border: "1px solid rgba(255,255,255,0.18)",
              color: "white",
              borderRadius: 10,
              padding: "6px 10px",
              cursor: "pointer",
            }}
          >
            Close
          </button>
        </div>

        <div style={{ marginTop: 12 }}>{props.children}</div>
      </div>
    </div>
  );
}

export default function WorldMap() {
  const [pins, setPins] = useState<PostPin[]>([]);
  const [loading, setLoading] = useState(true);
  const [draftLatLng, setDraftLatLng] = useState<{
    lat: number;
    lng: number;
  } | null>(null);
  const [draftText, setDraftText] = useState("");
  const [draftFile, setDraftFile] = useState<File | null>(null);
  const [posting, setPosting] = useState(false);

  useMemo(() => {
    fixLeafletMarkerIcons();

    async function loadPosts() {
      setLoading(true);

      const { data, error } = await supabase
        .from("Posts")
        .select("*")
        .order("created_at", { ascending: false });

      if (error) {
        console.error("Error loading Posts:", {
          message: error?.message,
          details: error?.details,
          hint: error?.hint,
          code: error?.code,
        });
      } else {
        setPins(data || []);
      }

      setLoading(false);
    }

    loadPosts();
    return null;
  }, []);

  const startCenter: [number, number] = [20, 0];
  const isModalOpen = draftLatLng !== null;

  function resetDraft() {
    setDraftLatLng(null);
    setDraftText("");
    setDraftFile(null);
  }

  async function addPost() {
    if (!draftLatLng) return;

    setPosting(true);

    try {
      const trimmed = draftText.trim();

      let imageUrl: string | null = null;

      if (draftFile) {
        if (draftFile.size > 5 * 1024 * 1024) {
          alert("Image too large. Please choose a file under 5 MB.");
          setPosting(false);
          return;
        }

        const fileExt = draftFile.name.split(".").pop() || "jpg";
        const filePath = `${crypto.randomUUID()}.${fileExt}`;

        const uploadResult = await supabase.storage
          .from("post-images")
          .upload(filePath, draftFile, {
            cacheControl: "3600",
            upsert: false,
          });

        if (uploadResult.error) {
          console.error("Error uploading image:", uploadResult.error);
          setPosting(false);
          return;
        }

        const publicUrlResult = supabase.storage
          .from("post-images")
          .getPublicUrl(filePath);

        imageUrl = publicUrlResult.data.publicUrl;
      }

      const { error } = await supabase.from("Posts").insert([
        {
          lat: draftLatLng.lat,
          lng: draftLatLng.lng,
          text: trimmed.length > 0 ? trimmed : null,
          image_url: imageUrl,
        },
      ]);

      if (error) {
        console.error("Error inserting post:", {
          message: error.message,
          details: error.details,
          hint: error.hint,
          code: error.code,
        });
        setPosting(false);
        return;
      }

      resetDraft();

      const { data, error: reloadError } = await supabase
        .from("Posts")
        .select("*")
        .order("created_at", { ascending: false });

      if (reloadError) {
        console.error("Error reloading posts:", reloadError);
      } else {
        setPins(data || []);
      }
    } finally {
      setPosting(false);
    }
  }

  return (
    <div style={{ height: "100vh", width: "100vw" }}>
      <MapContainer
        center={startCenter}
        zoom={2}
        minZoom={2}
        style={{ height: "100%", width: "100%" }}
        worldCopyJump={true}
      >
        <TileLayer
          attribution="&copy; OpenStreetMap contributors &copy; CARTO"
          url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
        />

        <ClickToStartPost
          onClickMap={(lat, lng) => {
            setDraftLatLng({ lat, lng });
            setDraftText("");
          }}
        />

        {pins.map((p) => (
          <Marker key={p.id} position={[p.lat, p.lng]}>
            <Popup>
              <div style={{ maxWidth: 240 }}>
                <div style={{ fontWeight: 800, marginBottom: 6 }}>
                  Anonymous
                </div>
                {(p as any).image_url && (
                  <img
                    src={(p as any).image_url}
                    alt="post"
                    style={{
                      width: "100%",
                      borderRadius: 10,
                      marginBottom: 8,
                      border: "1px solid rgba(255,255,255,0.12)",
                    }}
                  />
                )}
                {p.text ? (
                  <div style={{ whiteSpace: "pre-wrap", marginBottom: 8 }}>
                    {p.text}
                  </div>
                ) : (
                  <div style={{ opacity: 0.8, marginBottom: 8 }}>No text.</div>
                )}
                <div style={{ fontSize: 12, opacity: 0.8 }}>
                  {p.lat.toFixed(5)}, {p.lng.toFixed(5)}
                </div>
              </div>
            </Popup>
          </Marker>
        ))}
      </MapContainer>

      <Modal
        isOpen={isModalOpen}
        title="Create anonymous post"
        onClose={resetDraft}
      >
        {draftLatLng && (
          <div style={{ fontSize: 12, opacity: 0.85, marginBottom: 10 }}>
            Location: {draftLatLng.lat.toFixed(5)}, {draftLatLng.lng.toFixed(5)}
          </div>
        )}

        <label style={{ display: "block", fontSize: 13, marginBottom: 6 }}>
          Text (optional)
        </label>

        <textarea
          value={draftText}
          onChange={(e) => setDraftText(e.target.value)}
          placeholder="Say anything. Keep it safe."
          rows={4}
          style={{
            width: "100%",
            background: "#070a0f",
            border: "1px solid rgba(255,255,255,0.14)",
            borderRadius: 12,
            padding: 10,
            color: "white",
            outline: "none",
            resize: "vertical",
          }}
        />

        <label style={{ display: "block", fontSize: 13, marginTop: 12, marginBottom: 6 }}>
          Photo (optional)
        </label>

        <input
          type="file"
          accept="image/*"
          onChange={(e) => {
            const file = e.target.files?.[0] || null;
            setDraftFile(file);
          }}
          style={{ color: "white" }}
        />

        <div style={{ fontSize: 12, opacity: 0.8, marginTop: 6 }}>
          Tip: keep it under about 5 MB.
        </div>

        <div
          style={{
            display: "flex",
            gap: 10,
            justifyContent: "flex-end",
            marginTop: 12,
          }}
        >
          <button
            onClick={resetDraft}
            style={{
              background: "transparent",
              border: "1px solid rgba(255,255,255,0.18)",
              color: "white",
              borderRadius: 12,
              padding: "10px 12px",
              cursor: "pointer",
            }}
          >
            Cancel
          </button>

          <button
            onClick={addPost}
            disabled={posting}
            style={{
              background: posting ? "rgba(255,255,255,0.7)" : "white",
              border: "1px solid rgba(255,255,255,0.18)",
              color: "black",
              borderRadius: 12,
              padding: "10px 12px",
              cursor: posting ? "not-allowed" : "pointer",
              fontWeight: 700,
            }}
          >
            {posting ? "Posting..." : "Post"}
          </button>
        </div>
      </Modal>
    </div>
  );
}
