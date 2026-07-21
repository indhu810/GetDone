import { supabase } from "../lib/supabase";

// 1. Fetch conversations for a specific user (joined with profiles & jobs)
export async function getConversations(userId) {
  if (!userId) return [];
  
  const { data, error } = await supabase
    .from("conversations")
    .select(`
      *,
      jobs(*),
      worker:profiles!worker_id(id, full_name),
      employer:profiles!employer_id(id, full_name)
    `)
    .or(`worker_id.eq.${userId},employer_id.eq.${userId}`)
    .order("last_message_at", { ascending: false });

  if (error) {
    console.error("Error loading conversations:", error);
    throw error;
  }
  return data;
}

// 2. Fetch messages in a conversation
export async function getMessages(conversationId) {
  const { data, error } = await supabase
    .from("messages")
    .select("*")
    .eq("conversation_id", conversationId)
    .order("created_at", { ascending: true });

  if (error) throw error;
  return data;
}

// 3. Send message, determine receiver, update last message and increment recipient unread count
export async function sendMessage(conversationId, senderId, messageText) {
  if (!conversationId || !senderId || !messageText.trim()) return;

  // Fetch conversation to determine the receiver and role
  const { data: conv, error: convErr } = await supabase
    .from("conversations")
    .select("*")
    .eq("id", conversationId)
    .single();

  if (convErr || !conv) {
    console.error("Could not find conversation for sending message:", convErr);
    throw new Error("Conversation not found.");
  }

  const isSenderWorker = conv.worker_id === senderId;
  const receiverId = isSenderWorker ? conv.employer_id : conv.worker_id;

  // Insert the message
  const { error: msgError } = await supabase
    .from("messages")
    .insert([
      {
        conversation_id: conversationId,
        sender_id: senderId,
        receiver_id: receiverId,
        message: messageText.trim(),
        is_seen: false,
      },
    ]);

  if (msgError) {
    console.error("Error inserting message:", msgError);
    throw msgError;
  }

  // Update the conversation's metadata and increment unread count for the receiver
  const updateData = {
    last_message: messageText.trim(),
    last_message_at: new Date().toISOString(),
  };

  if (isSenderWorker) {
    updateData.unread_count_employer = (conv.unread_count_employer || 0) + 1;
  } else {
    updateData.unread_count_worker = (conv.unread_count_worker || 0) + 1;
  }

  const { error: convUpdateErr } = await supabase
    .from("conversations")
    .update(updateData)
    .eq("id", conversationId);

  if (convUpdateErr) {
    console.error("Error updating conversation metadata:", convUpdateErr);
  }

  // Insert a notification for the receiver (non-blocking — don't throw on failure)
  try {
    await supabase.from("notifications").insert([
      {
        user_id: receiverId,
        title: "New Message",
        message: messageText.trim().length > 80
          ? messageText.trim().substring(0, 80) + "…"
          : messageText.trim(),
        type: "new_message",
        reference_id: conversationId,
        is_read: false,
      },
    ]);
  } catch (notifErr) {
    console.warn("Could not insert message notification:", notifErr);
  }
}

// 4. Mark messages as read and clear unread counts
export async function markMessagesAsSeen(conversationId, userId) {
  if (!conversationId || !userId) return;

  // Mark all messages sent by the other user as read
  const { error: msgErr } = await supabase
    .from("messages")
    .update({ is_seen: true })
    .eq("conversation_id", conversationId)
    .neq("sender_id", userId) // only mark messages sent by the other person
    .eq("is_seen", false);

  if (msgErr) {
    console.error("Error marking messages as seen:", msgErr);
  }

  // Fetch the conversation roles
  const { data: conv, error: convErr } = await supabase
    .from("conversations")
    .select("worker_id, employer_id")
    .eq("id", conversationId)
    .single();

  if (convErr || !conv) return;

  // Reset the unread count for the logged-in user
  const resetData = {};
  if (conv.worker_id === userId) {
    resetData.unread_count_worker = 0;
  } else if (conv.employer_id === userId) {
    resetData.unread_count_employer = 0;
  }

  if (Object.keys(resetData).length > 0) {
    const { error: updateErr } = await supabase
      .from("conversations")
      .update(resetData)
      .eq("id", conversationId);
      
    if (updateErr) {
      console.error("Error resetting unread count:", updateErr);
    }
  }
}

// 5. Get or create a unique conversation between worker & employer for a specific job
export const getOrCreateConversation = async (jobId, workerId, employerId) => {
  if (!jobId || !workerId || !employerId) {
    console.error("getOrCreateConversation missing parameters:", { jobId, workerId, employerId });
    throw new Error("Missing parameters: job_id, worker_id, and employer_id are required.");
  }

  if (workerId === employerId) {
    console.error("Self-chat prevention triggered. Worker ID and Employer ID are identical:", workerId);
    throw new Error("Cannot create a conversation: Worker and Employer must be different users.");
  }

  const { data, error } = await supabase
    .from("conversations")
    .select("*")
    .eq("job_id", jobId)
    .eq("worker_id", workerId)
    .eq("employer_id", employerId)
    .maybeSingle();

  if (error) {
    console.error("Error fetching conversation:", error);
    return null;
  }

  // If exists → return it
  if (data) return data;

  // If not exists → create new
  const { data: newConv, error: insertError } = await supabase
    .from("conversations")
    .insert([
      {
        job_id: jobId,
        worker_id: workerId,
        employer_id: employerId,
        unread_count_worker: 0,
        unread_count_employer: 0
      },
    ])
    .select()
    .single();

  if (insertError) {
    console.error("Error creating conversation:", insertError);
    return null;
  }

  return newConv;
};