'use client';

import { useState, useCallback, useEffect } from 'react';
import { MessageCircle, ThumbsUp, Reply, Send, ChevronDown, ChevronUp } from 'lucide-react';
import { cn, formatRelativeTime } from '@/lib/utils';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';
import { Avatar } from '@/components/ui/Avatar';
import { createClient } from '@/lib/supabase/client';
import type { Comment } from '@/lib/types/database';

interface CommentWithReplies extends Comment {
  replies?: Comment[];
  author_avatar?: string | null;
}

interface CommentSectionProps {
  compositionId: string;
  initialComments?: CommentWithReplies[];
}

export function CommentSection({ compositionId, initialComments = [] }: CommentSectionProps) {
  const [comments, setComments] = useState<CommentWithReplies[]>(initialComments);
  const [isLoading, setIsLoading] = useState(false);

  // 댓글 불러오기
  useEffect(() => {
    async function fetchComments() {
      const supabase = createClient();
      const { data } = await supabase
        .from('comments')
        .select('*')
        .eq('composition_id', compositionId)
        .eq('is_hidden', false)
        .order('created_at', { ascending: true });

      if (data) {
        // 대댓글 구조로 변환
        const parentComments: CommentWithReplies[] = [];
        const replyMap = new Map<string, Comment[]>();

        data.forEach((comment: Comment) => {
          if (comment.parent_id) {
            const replies = replyMap.get(comment.parent_id) || [];
            replies.push(comment);
            replyMap.set(comment.parent_id, replies);
          } else {
            parentComments.push(comment);
          }
        });

        parentComments.forEach((parent) => {
          parent.replies = replyMap.get(parent.id) || [];
        });

        setComments(parentComments);
      }
    }

    if (initialComments.length === 0) {
      fetchComments();
    }
  }, [compositionId, initialComments]);

  return (
    <div className="space-y-6">
      <h3 className="flex items-center gap-2 text-lg font-semibold text-zinc-100">
        <MessageCircle className="w-5 h-5" />
        댓글 {comments.length > 0 && `(${comments.length})`}
      </h3>

      {/* 댓글 작성 폼 */}
      <CommentForm
        compositionId={compositionId}
        onCommentAdded={(newComment) =>
          setComments((prev) => [...prev, { ...newComment, replies: [] }])
        }
      />

      {/* 댓글 목록 */}
      <div className="space-y-4">
        {comments.length === 0 ? (
          <div className="text-center py-8 text-zinc-500">
            <MessageCircle className="w-8 h-8 mx-auto mb-2 opacity-50" />
            <p className="text-sm">아직 댓글이 없습니다. 첫 댓글을 남겨보세요!</p>
          </div>
        ) : (
          comments.map((comment) => (
            <CommentItem
              key={comment.id}
              comment={comment}
              compositionId={compositionId}
              onReplyAdded={(reply) => {
                setComments((prev) =>
                  prev.map((c) =>
                    c.id === comment.id
                      ? { ...c, replies: [...(c.replies || []), reply] }
                      : c
                  )
                );
              }}
            />
          ))
        )}
      </div>
    </div>
  );
}

/** 개별 댓글 */
function CommentItem({
  comment,
  compositionId,
  onReplyAdded,
}: {
  comment: CommentWithReplies;
  compositionId: string;
  onReplyAdded: (reply: Comment) => void;
}) {
  const [showReplies, setShowReplies] = useState(true);
  const [showReplyForm, setShowReplyForm] = useState(false);
  const [likes, setLikes] = useState(comment.upvote_count);

  const handleLike = async () => {
    const prev = likes;
    setLikes((v) => v + 1);

    try {
      const supabase = createClient();
      await supabase.from('comment_votes').insert({
        comment_id: comment.id,
      });
    } catch {
      setLikes(prev);
    }
  };

  const authorName = comment.author_nickname || '익명';

  return (
    <div className="space-y-3">
      <div className="flex gap-3">
        <Avatar src={null} alt={authorName} size="sm" />
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <span className="text-sm font-medium text-zinc-200">{authorName}</span>
            <span className="text-xs text-zinc-500">
              {formatRelativeTime(comment.created_at)}
            </span>
          </div>
          <p className="text-sm text-zinc-300 whitespace-pre-wrap break-words">
            {comment.content}
          </p>
          <div className="flex items-center gap-3 mt-2">
            <button
              type="button"
              onClick={handleLike}
              className="flex items-center gap-1 text-xs text-zinc-500 hover:text-zinc-300 transition-colors"
            >
              <ThumbsUp className="w-3.5 h-3.5" />
              {likes > 0 && likes}
            </button>
            <button
              type="button"
              onClick={() => setShowReplyForm(!showReplyForm)}
              className="flex items-center gap-1 text-xs text-zinc-500 hover:text-zinc-300 transition-colors"
            >
              <Reply className="w-3.5 h-3.5" />
              답글
            </button>
          </div>
        </div>
      </div>

      {/* 답글 작성 폼 */}
      {showReplyForm && (
        <div className="ml-11">
          <CommentForm
            compositionId={compositionId}
            parentId={comment.id}
            onCommentAdded={(reply) => {
              onReplyAdded(reply);
              setShowReplyForm(false);
            }}
            compact
          />
        </div>
      )}

      {/* 대댓글 목록 */}
      {comment.replies && comment.replies.length > 0 && (
        <div className="ml-11 space-y-3">
          <button
            type="button"
            onClick={() => setShowReplies(!showReplies)}
            className="flex items-center gap-1 text-xs text-zinc-500 hover:text-zinc-300 transition-colors"
          >
            {showReplies ? (
              <ChevronUp className="w-3.5 h-3.5" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" />
            )}
            답글 {comment.replies.length}개
          </button>
          {showReplies &&
            comment.replies.map((reply) => (
              <div key={reply.id} className="flex gap-3">
                <Avatar src={null} alt={reply.author_nickname || '익명'} size="xs" />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-sm font-medium text-zinc-300">
                      {reply.author_nickname || '익명'}
                    </span>
                    <span className="text-xs text-zinc-500">
                      {formatRelativeTime(reply.created_at)}
                    </span>
                  </div>
                  <p className="text-sm text-zinc-400 whitespace-pre-wrap break-words">
                    {reply.content}
                  </p>
                </div>
              </div>
            ))}
        </div>
      )}
    </div>
  );
}

/** 댓글 작성 폼 */
function CommentForm({
  compositionId,
  parentId,
  onCommentAdded,
  compact = false,
}: {
  compositionId: string;
  parentId?: string;
  onCommentAdded: (comment: Comment) => void;
  compact?: boolean;
}) {
  const [content, setContent] = useState('');
  const [nickname, setNickname] = useState('');
  const [password, setPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async () => {
    if (!content.trim()) {
      setError('댓글 내용을 입력하세요.');
      return;
    }
    if (!nickname.trim()) {
      setError('닉네임을 입력하세요.');
      return;
    }
    if (!password.trim() || password.length < 4) {
      setError('비밀번호는 4자 이상이어야 합니다.');
      return;
    }

    setIsSubmitting(true);
    setError('');

    try {
      const supabase = createClient();

      const { data, error: insertError } = await supabase
        .from('comments')
        .insert({
          composition_id: compositionId,
          parent_id: parentId || null,
          author_nickname: nickname.trim(),
          author_password_hash: password, // 서버에서 해시 처리
          content: content.trim(),
        })
        .select()
        .single();

      if (insertError) throw insertError;
      if (data) {
        onCommentAdded(data);
        setContent('');
      }
    } catch (err) {
      setError('댓글 등록에 실패했습니다. 다시 시도해주세요.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className={cn('space-y-3', compact ? 'p-3 bg-zinc-800/50 rounded-lg' : 'p-4 bg-zinc-900 border border-zinc-800 rounded-xl')}>
      {/* 비회원 필드 */}
      <div className="grid grid-cols-2 gap-3">
        <Input
          placeholder="닉네임"
          value={nickname}
          onChange={(e) => setNickname(e.target.value)}
          className="text-xs"
        />
        <Input
          type="password"
          placeholder="비밀번호 (4자 이상)"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="text-xs"
        />
      </div>

      <div className="flex gap-2">
        <Textarea
          placeholder={parentId ? '답글을 입력하세요...' : '댓글을 입력하세요...'}
          value={content}
          onChange={(e) => setContent(e.target.value)}
          className="text-sm min-h-[60px] flex-1"
          rows={compact ? 2 : 3}
        />
      </div>

      {error && <p className="text-xs text-red-400">{error}</p>}

      <div className="flex justify-end">
        <Button
          size="sm"
          onClick={handleSubmit}
          loading={isSubmitting}
          disabled={!content.trim()}
        >
          <Send className="w-3.5 h-3.5" />
          {parentId ? '답글 등록' : '댓글 등록'}
        </Button>
      </div>
    </div>
  );
}
