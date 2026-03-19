type Sender = {
  id: string;
  name: string;
  email: string;
};

type MessageWithSender = {
  id: string;
  content: string;
  fileUrl: string | null;
  fileName: string | null;
  createdAt: Date;
  sender: Sender;
};

export function formatMessage(message: MessageWithSender) {
  return {
    id: message.id,
    content: message.content,
    fileUrl: message.fileUrl,
    fileName: message.fileName,
    createdAt: message.createdAt,
    sender: message.sender
  };
}
