"use client";

import type { PostgrestError } from "@supabase/supabase-js";
import { getSupabaseClient } from "./supabase";
import type { ChatMessage, DocumentDetail, DocumentMember, DocumentSummary, Role, User } from "./types";

type ProfileRow = {
  id: string;
  email: string;
  name: string;
};

type MembershipRow = {
  document_id: string;
  role: Role;
  user_id: string;
};

type DocumentRow = {
  id: string;
  title: string;
  content: string;
  owner_id: string;
  updated_at: string;
};

type DocumentMutationRow = Pick<DocumentRow, "id" | "title" | "content" | "owner_id">;

type MessageRow = {
  id: string;
  content: string;
  file_name: string | null;
  file_url: string | null;
  created_at: string;
  sender_id: string;
};

function getDisplayName(user: { email?: string | null; user_metadata?: Record<string, unknown> }) {
  const rawName = typeof user.user_metadata?.name === "string" ? user.user_metadata.name.trim() : "";
  if (rawName) {
    return rawName;
  }

  return user.email?.split("@")[0] ?? "Workspace Member";
}

function toUser(profile: ProfileRow): User {
  return {
    id: profile.id,
    email: profile.email,
    name: profile.name
  };
}

function formatSupabaseError(error: PostgrestError | Error | null | undefined, fallback: string) {
  const message = error?.message?.trim();

  if (!message) {
    return fallback;
  }

  if (message.includes("relation") && message.includes("does not exist")) {
    return "Supabase tables are missing. Run the SQL setup before using direct Supabase mode.";
  }

  return message;
}

async function ensureCurrentProfile() {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase.auth.getUser();

  if (error || !data.user) {
    throw new Error("Please sign in again.");
  }

  if (!data.user.email) {
    throw new Error("Your Supabase account is missing an email address.");
  }

  const payload = {
    id: data.user.id,
    email: data.user.email,
    name: getDisplayName(data.user)
  };

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .upsert(payload, { onConflict: "id" })
    .select("id, email, name")
    .single();

  if (profileError || !profile) {
    throw new Error(formatSupabaseError(profileError, "Unable to load your profile."));
  }

  return {
    profile: profile as ProfileRow,
    accessToken: data.user.aud ? (await supabase.auth.getSession()).data.session?.access_token ?? null : null
  };
}

async function fetchProfilesByIds(userIds: string[]) {
  if (userIds.length === 0) {
    return new Map<string, ProfileRow>();
  }

  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from("profiles")
    .select("id, email, name")
    .in("id", userIds);

  if (error) {
    throw new Error(formatSupabaseError(error, "Unable to load profiles."));
  }

  return new Map((data ?? []).map((entry) => [entry.id, entry as ProfileRow]));
}

function mapMessage(message: MessageRow, senderProfiles: Map<string, ProfileRow>): ChatMessage {
  return {
    id: message.id,
    content: message.content,
    fileName: message.file_name,
    fileUrl: message.file_url,
    createdAt: message.created_at,
    sender: senderProfiles.get(message.sender_id)
      ? toUser(senderProfiles.get(message.sender_id)!)
      : null
  };
}

export async function directFetchCurrentUser() {
  const { profile, accessToken } = await ensureCurrentProfile();

  return {
    user: toUser(profile),
    accessToken
  };
}

export async function directFetchDocuments(): Promise<DocumentSummary[]> {
  const supabase = getSupabaseClient();
  const { profile } = await ensureCurrentProfile();

  const { data: memberships, error: membershipsError } = await supabase
    .from("document_members")
    .select("document_id, role, user_id")
    .eq("user_id", profile.id);

  if (membershipsError) {
    throw new Error(formatSupabaseError(membershipsError, "Unable to load documents."));
  }

  const membershipRows = (memberships ?? []) as MembershipRow[];
  if (membershipRows.length === 0) {
    return [];
  }

  const { data: documents, error: documentsError } = await supabase
    .from("documents")
    .select("id, title, content, owner_id, updated_at")
    .in(
      "id",
      membershipRows.map((entry) => entry.document_id)
    )
    .order("updated_at", { ascending: false });

  if (documentsError) {
    throw new Error(formatSupabaseError(documentsError, "Unable to load documents."));
  }

  const roleByDocumentId = new Map(
    membershipRows.map((entry) => [entry.document_id, entry.role])
  );

  return ((documents ?? []) as DocumentRow[]).map((document) => ({
    id: document.id,
    title: document.title,
    updatedAt: document.updated_at,
    ownerId: document.owner_id,
    role: roleByDocumentId.get(document.id) ?? "VIEWER"
  }));
}

export async function directCreateDocument(title?: string) {
  const supabase = getSupabaseClient();
  await ensureCurrentProfile();

  const { data: document, error: documentError } = await supabase
    .rpc("create_document", {
      document_title: title?.trim() || "Untitled Document"
    })
    .single();

  if (documentError || !document) {
    throw new Error(formatSupabaseError(documentError, "Unable to create document."));
  }

  const createdDocument = document as DocumentMutationRow;

  return {
    id: createdDocument.id,
    title: createdDocument.title,
    ownerId: createdDocument.owner_id,
    content: createdDocument.content
  };
}

export async function directFetchDocument(documentId: string): Promise<DocumentDetail> {
  const supabase = getSupabaseClient();

  const { data: document, error: documentError } = await supabase
    .from("documents")
    .select("id, title, content, owner_id")
    .eq("id", documentId)
    .single();

  if (documentError || !document) {
    throw new Error(formatSupabaseError(documentError, "Unable to load document."));
  }

  const { data: members, error: membersError } = await supabase
    .from("document_members")
    .select("document_id, role, user_id")
    .eq("document_id", documentId)
    .order("created_at", { ascending: true });

  if (membersError) {
    throw new Error(formatSupabaseError(membersError, "Unable to load document members."));
  }

  const membershipRows = (members ?? []) as MembershipRow[];
  const profiles = await fetchProfilesByIds(membershipRows.map((entry) => entry.user_id));

  return {
    id: document.id,
    title: document.title,
    content: document.content,
    ownerId: document.owner_id,
    members: membershipRows.map((member) => {
      const profile = profiles.get(member.user_id);

      return {
        userId: member.user_id,
        email: profile?.email ?? "",
        name: profile?.name ?? "Unknown user",
        role: member.role
      };
    })
  };
}

export async function directUpdateDocument(
  documentId: string,
  payload: { title?: string; content?: string }
) {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from("documents")
    .update({
      ...(payload.title !== undefined ? { title: payload.title } : {}),
      ...(payload.content !== undefined ? { content: payload.content } : {})
    })
    .eq("id", documentId)
    .select("id, title, content, owner_id")
    .single();

  if (error || !data) {
    throw new Error(formatSupabaseError(error, "Unable to update document."));
  }

  return {
    id: data.id,
    title: data.title,
    content: data.content,
    ownerId: data.owner_id
  };
}

export async function directDeleteDocument(documentId: string) {
  const supabase = getSupabaseClient();
  const { error } = await supabase.from("documents").delete().eq("id", documentId);

  if (error) {
    throw new Error(formatSupabaseError(error, "Unable to delete document."));
  }

  return { success: true };
}

export async function directShareDocument(
  documentId: string,
  payload: { email: string; role: "EDITOR" | "VIEWER" }
) {
  const supabase = getSupabaseClient();
  const normalizedEmail = payload.email.trim().toLowerCase();

  const { data: targetProfile, error: profileError } = await supabase
    .from("profiles")
    .select("id, email, name")
    .ilike("email", normalizedEmail)
    .maybeSingle();

  if (profileError) {
    throw new Error(formatSupabaseError(profileError, "Unable to find that teammate."));
  }

  if (!targetProfile) {
    throw new Error("No Supabase user profile exists for that email yet.");
  }

  const { data: document, error: documentError } = await supabase
    .from("documents")
    .select("owner_id")
    .eq("id", documentId)
    .single();

  if (documentError || !document) {
    throw new Error(formatSupabaseError(documentError, "Document not found."));
  }

  if (document.owner_id === targetProfile.id) {
    throw new Error("Owner role cannot be changed.");
  }

  const { error: membershipError } = await supabase.from("document_members").upsert(
    {
      document_id: documentId,
      user_id: targetProfile.id,
      role: payload.role
    },
    { onConflict: "document_id,user_id" }
  );

  if (membershipError) {
    throw new Error(formatSupabaseError(membershipError, "Unable to share document."));
  }

  return {
    userId: targetProfile.id,
    email: targetProfile.email,
    name: targetProfile.name,
    role: payload.role
  } satisfies DocumentMember;
}

export async function directUpdateMemberRole(
  documentId: string,
  userId: string,
  payload: { role: "EDITOR" | "VIEWER" }
) {
  const supabase = getSupabaseClient();
  const { error } = await supabase
    .from("document_members")
    .update({ role: payload.role })
    .eq("document_id", documentId)
    .eq("user_id", userId);

  if (error) {
    throw new Error(formatSupabaseError(error, "Unable to update member role."));
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("id, email, name")
    .eq("id", userId)
    .single();

  if (profileError || !profile) {
    throw new Error(formatSupabaseError(profileError, "Unable to load updated member."));
  }

  return {
    userId: profile.id,
    email: profile.email,
    name: profile.name,
    role: payload.role
  } satisfies DocumentMember;
}

export async function directRemoveMember(documentId: string, userId: string) {
  const supabase = getSupabaseClient();
  const { error } = await supabase
    .from("document_members")
    .delete()
    .eq("document_id", documentId)
    .eq("user_id", userId);

  if (error) {
    throw new Error(formatSupabaseError(error, "Unable to remove member."));
  }

  return { success: true };
}

export async function directFetchMessages(documentId: string, cursor?: string | null) {
  const supabase = getSupabaseClient();
  let cursorCreatedAt: string | null = null;

  if (cursor) {
    const { data: cursorMessage, error: cursorError } = await supabase
      .from("messages")
      .select("created_at")
      .eq("id", cursor)
      .maybeSingle();

    if (cursorError) {
      throw new Error(formatSupabaseError(cursorError, "Unable to load older messages."));
    }

    cursorCreatedAt = cursorMessage?.created_at ?? null;
  }

  let query = supabase
    .from("messages")
    .select("id, content, file_name, file_url, created_at, sender_id")
    .eq("document_id", documentId)
    .order("created_at", { ascending: false })
    .limit(31);

  if (cursorCreatedAt) {
    query = query.lt("created_at", cursorCreatedAt);
  }

  const { data, error } = await query;

  if (error) {
    throw new Error(formatSupabaseError(error, "Unable to load messages."));
  }

  const rows = (data ?? []) as MessageRow[];
  const hasMore = rows.length > 30;
  const slice = hasMore ? rows.slice(0, 30) : rows;
  const senderProfiles = await fetchProfilesByIds(slice.map((entry) => entry.sender_id));

  return {
    messages: slice.map((message) => mapMessage(message, senderProfiles)),
    nextCursor: hasMore ? slice[slice.length - 1]?.id ?? null : null
  };
}

export async function directSendMessage(documentId: string, content: string) {
  const supabase = getSupabaseClient();
  const { profile } = await ensureCurrentProfile();

  const { data, error } = await supabase
    .from("messages")
    .insert({
      document_id: documentId,
      sender_id: profile.id,
      content
    })
    .select("id, content, file_name, file_url, created_at, sender_id")
    .single();

  if (error || !data) {
    throw new Error(formatSupabaseError(error, "Unable to send message."));
  }

  return mapMessage(data as MessageRow, new Map([[profile.id, profile]]));
}

export async function directUploadFile(documentId: string, file: File) {
  const supabase = getSupabaseClient();
  const { profile } = await ensureCurrentProfile();
  const safeFileName = file.name.replace(/\s+/g, "-");
  const storagePath = `${documentId}/${Date.now()}-${crypto.randomUUID()}-${safeFileName}`;

  const { error: uploadError } = await supabase.storage
    .from("syncdoc-uploads")
    .upload(storagePath, file, {
      cacheControl: "3600",
      upsert: false
    });

  if (uploadError) {
    throw new Error(uploadError.message);
  }

  const {
    data: { publicUrl }
  } = supabase.storage.from("syncdoc-uploads").getPublicUrl(storagePath);

  const { data, error } = await supabase
    .from("messages")
    .insert({
      document_id: documentId,
      sender_id: profile.id,
      content: "",
      file_name: file.name,
      file_url: publicUrl
    })
    .select("id, content, file_name, file_url, created_at, sender_id")
    .single();

  if (error || !data) {
    throw new Error(formatSupabaseError(error, "Unable to save uploaded file."));
  }

  return mapMessage(data as MessageRow, new Map([[profile.id, profile]]));
}
