"use client";

import { useEffect, useState, useMemo } from "react";
import { createClient } from "@/lib/supabase/client";
import { UserAvatar } from "@/components/shared/avatar";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";

interface Profile {
  id: string;
  display_name: string;
  avatar_url: string | null;
}

interface MemberPickerProps {
  selectedIds: string[];
  onSelectionChange: (ids: string[]) => void;
  excludeIds?: string[];
}

export function MemberPicker({
  selectedIds,
  onSelectionChange,
  excludeIds = [],
}: MemberPickerProps) {
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchProfiles() {
      const supabase = createClient();

      const {
        data: { user },
      } = await supabase.auth.getUser();

      const { data, error } = await supabase
        .from("profiles")
        .select("id, display_name, avatar_url")
        .order("display_name", { ascending: true });

      if (error) {
        console.error("Failed to fetch profiles:", error.message);
        setLoading(false);
        return;
      }

      const currentUserId = user?.id;
      const excludeSet = new Set([
        ...(currentUserId ? [currentUserId] : []),
        ...excludeIds,
      ]);

      setProfiles(
        (data ?? []).filter((p: Profile) => !excludeSet.has(p.id))
      );
      setLoading(false);
    }

    fetchProfiles();
  }, [excludeIds]);

  const filteredProfiles = useMemo(() => {
    if (!search.trim()) return profiles;
    const query = search.toLowerCase();
    return profiles.filter((p) =>
      p.display_name.toLowerCase().includes(query)
    );
  }, [profiles, search]);

  function toggleMember(id: string) {
    if (selectedIds.includes(id)) {
      onSelectionChange(selectedIds.filter((sid) => sid !== id));
    } else {
      onSelectionChange([...selectedIds, id]);
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <Input
        type="search"
        placeholder="Search members..."
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        className="w-full"
      />

      {loading ? (
        <p className="text-sm text-muted-foreground py-4 text-center">
          Loading members...
        </p>
      ) : filteredProfiles.length === 0 ? (
        <p className="text-sm text-muted-foreground py-4 text-center">
          No members found.
        </p>
      ) : (
        <ul className="flex flex-col gap-1">
          {filteredProfiles.map((profile) => {
            const isSelected = selectedIds.includes(profile.id);

            return (
              <li key={profile.id}>
                <Label
                  htmlFor={`member-${profile.id}`}
                  className="flex items-center gap-3 rounded-lg px-3 py-2.5 hover:bg-accent cursor-pointer"
                >
                  <Checkbox
                    id={`member-${profile.id}`}
                    checked={isSelected}
                    onCheckedChange={() => toggleMember(profile.id)}
                  />
                  <UserAvatar
                    src={profile.avatar_url}
                    name={profile.display_name}
                    size="sm"
                  />
                  <span className="text-sm font-medium">
                    {profile.display_name}
                  </span>
                </Label>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
