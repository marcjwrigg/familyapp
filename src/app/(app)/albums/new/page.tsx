"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { PageHeader } from "@/components/shared/page-header";
import { MemberPicker } from "@/components/shared/member-picker";
import { Switch } from "@/components/ui/switch";
import { createClient } from "@/lib/supabase/client";
import { Loader2 } from "lucide-react";

export default function NewAlbumPage() {
  const router = useRouter();
  const supabase = createClient();

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [isPublic, setIsPublic] = useState(false);
  const [selectedMembers, setSelectedMembers] = useState<string[]>([]);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();

    if (!name.trim()) {
      setError("Album name is required.");
      return;
    }

    setCreating(true);
    setError(null);

    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        setError("You must be logged in to create an album.");
        setCreating(false);
        return;
      }

      // Create the album
      const { data: album, error: albumError } = await supabase
        .from("albums")
        .insert({
          name: name.trim(),
          description: description.trim() || null,
          is_public: isPublic,
          created_by: user.id,
        })
        .select()
        .single();

      if (albumError) {
        throw new Error(albumError.message);
      }

      // Add self as owner first (must be separate so RLS recognizes ownership)
      const { error: ownerError } = await supabase
        .from("album_members")
        .insert({
          album_id: album.id,
          user_id: user.id,
          role: "owner" as const,
        });

      if (ownerError) {
        throw new Error(ownerError.message);
      }

      // Then add other members as editors
      if (selectedMembers.length > 0) {
        const { error: membersError } = await supabase
          .from("album_members")
          .insert(
            selectedMembers.map((memberId) => ({
              album_id: album.id,
              user_id: memberId,
              role: "editor" as const,
            })),
          );

        if (membersError) {
          throw new Error(membersError.message);
        }
      }

      router.push(`/albums/${album.id}`);
    } catch (err: any) {
      console.error("Error creating album:", err);
      setError(err.message || "Failed to create album.");
      setCreating(false);
    }
  }

  return (
    <div className="flex flex-col gap-6 pb-20">
      <PageHeader title="New Album" backHref="/albums" />

      <form onSubmit={handleSubmit} className="flex flex-col gap-6 px-4">
        <div className="flex flex-col gap-2">
          <Label htmlFor="album-name">Album Name</Label>
          <Input
            id="album-name"
            placeholder="e.g. Summer Vacation 2026"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            autoFocus
          />
        </div>

        <div className="flex flex-col gap-2">
          <Label htmlFor="album-description">Description (optional)</Label>
          <Textarea
            id="album-description"
            placeholder="What is this album about?"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={3}
          />
        </div>

        <div className="flex items-center justify-between rounded-lg border p-4">
          <div className="flex flex-col gap-1">
            <Label htmlFor="is-public">Share with everyone</Label>
            <p className="text-muted-foreground text-xs">
              All family members can view this album
            </p>
          </div>
          <Switch
            id="is-public"
            checked={isPublic}
            onCheckedChange={setIsPublic}
          />
        </div>

        {!isPublic && (
          <div className="flex flex-col gap-2">
            <Label>Share with specific members (optional)</Label>
            <MemberPicker
              selectedIds={selectedMembers}
              onSelectionChange={setSelectedMembers}
            />
          </div>
        )}

        {error && (
          <p className="text-destructive text-sm">{error}</p>
        )}

        <Button type="submit" disabled={creating || !name.trim()}>
          {creating ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Creating...
            </>
          ) : (
            "Create Album"
          )}
        </Button>
      </form>
    </div>
  );
}
