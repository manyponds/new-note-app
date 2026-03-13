import { toast } from 'sonner'
import useStore from './store'
import { findSourceRange, stripHtml } from './lib/app-helpers'

const ORGANIZE_PROMPT = `You are an AI assistant that organizes messy notes into structured folders and items.

Given the user's messy notes and existing organized items, analyze the content and produce:
1. Folders for organizing when needed
2. New items extracted from the notes
3. Updates to existing items when the new messy input is clearly about something already tracked

Rules:
- Prefer updating an existing item over creating a duplicate when the subject clearly matches
- All automatic output should be todos unless the user content is clearly reference-only
- Keep item text concise but complete
- Detect priority: "urgent", "asap", "p1" -> high
- Detect status and due date when explicit
- Include a short sourceSnippet copied from the messy note for every item
- Only create sub-items under organized items, never under messy items
- For updates, return the existing item id in itemId and the fields that should change

Respond with JSON only:
{
  "folders": [
    { "name": "Folder Name" }
  ],
  "operations": [
    {
      "action": "create" | "update",
      "itemId": "existing-item-id-or-null",
      "content": "Item title",
      "folderName": "Folder Name",
      "sourceNoteIndex": 0,
      "sourceSnippet": "Exact supporting snippet from the note",
      "tags": ["tag1"],
      "priority": "high|normal|low",
      "status": "open|in-progress|blocked|done",
      "dueDate": "YYYY-MM-DD or null",
      "parentItemId": "existing-parent-id-or-null"
    }
  ]
}
`

let debounceTimer = null

function clone(value) {
  return JSON.parse(JSON.stringify(value))
}

function buildSourceLink(sourceItem, sourceSnippet) {
  return {
    sourceItemId: sourceItem.id,
    sourceSnippet: sourceSnippet || null,
    sourceRange: findSourceRange(sourceItem.body || '', sourceSnippet || ''),
    lastSyncedAt: Date.now(),
  }
}

function summarizeOperationCount(createdCount, updatedCount) {
  if (createdCount > 0 && updatedCount > 0) return `organized ${createdCount} new and ${updatedCount} existing`
  if (createdCount > 0) return `organized ${createdCount} new item${createdCount === 1 ? '' : 's'}`
  if (updatedCount > 0) return `updated ${updatedCount} existing item${updatedCount === 1 ? '' : 's'}`
  return 'nothing new to organize'
}

export function scheduleOrganize() {
  if (debounceTimer) clearTimeout(debounceTimer)
  debounceTimer = setTimeout(runOrganize, 5000)
}

export async function runOrganize() {
  const store = useStore.getState()
  const { items, apiKey, aiFolders, setIsOrganizing } = store

  if (!apiKey || items.length === 0) return

  const messyItems = items.filter((item) =>
    item.messy && !item.archived && !item.parentItemId &&
    stripHtml(item.body || '').trim()
  )
  if (messyItems.length === 0) return

  const beforeItems = clone(store.items)
  const beforeFolders = clone(store.aiFolders)
  const beforeActiveItemId = store.activeItemId

  setIsOrganizing(true)

  try {
    const notesText = messyItems
      .map((item, index) => `--- Note ${index} (${item.title || 'Untitled'}) ---\n${stripHtml(item.body || '')}`)
      .join('\n\n')

    const organizedItems = items.filter((item) => !item.messy && !item.archived && !item.parentItemId)
    const existingContext = organizedItems.length > 0
      ? `\n\nExisting organized items you may update instead of duplicating:\n${organizedItems.map((item) => `- [${item.id}] ${item.title} | folder: ${aiFolders.find((folder) => folder.id === item.folderId)?.name || 'none'} | priority: ${item.priority || 'normal'} | status: ${item.status || 'open'} | tags: ${(item.tags || []).join(', ')}`).join('\n')}`
      : ''

    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
        'anthropic-dangerous-direct-browser-access': 'true',
      },
      body: JSON.stringify({
        model: 'claude-sonnet-4-20250514',
        max_tokens: 3072,
        messages: [
          {
            role: 'user',
            content: `${ORGANIZE_PROMPT}\n\nHere are the user's messy notes:\n\n${notesText}${existingContext}`,
          },
        ],
      }),
    })

    if (!response.ok) {
      const err = await response.text()
      console.error('AI organize error:', err)
      setIsOrganizing(false)
      return
    }

    const data = await response.json()
    const text = data.content?.[0]?.text || ''
    const jsonMatch = text.match(/\{[\s\S]*\}/)
    if (!jsonMatch) {
      console.error('AI returned no valid JSON')
      setIsOrganizing(false)
      return
    }

    const result = JSON.parse(jsonMatch[0])
    const operations = Array.isArray(result.operations) ? result.operations : []

    const folderMap = {}
    for (const folder of result.folders || []) {
      const existing = store.aiFolders.find((entry) => entry.name.toLowerCase() === folder.name.toLowerCase())
      if (existing) {
        folderMap[folder.name] = existing.id
      } else {
        const firstOperation = operations.find((operation) => operation.folderName === folder.name)
        const sourceItem = firstOperation ? messyItems[firstOperation.sourceNoteIndex] : null
        const newFolderId = store.addAIFolder({
          name: folder.name,
          workspace: sourceItem?.workspace || null,
        })
        folderMap[folder.name] = newFolderId
      }
    }

    let createdCount = 0
    let updatedCount = 0
    const touchedFolderNames = new Set()

    for (const operation of operations) {
      const sourceItem = messyItems[operation.sourceNoteIndex]
      if (!sourceItem) continue

      const sourceLink = buildSourceLink(sourceItem, operation.sourceSnippet || operation.content || '')
      const folderId = operation.folderName ? folderMap[operation.folderName] : null
      if (operation.folderName && folderId) touchedFolderNames.add(operation.folderName)

      if (operation.action === 'update' && operation.itemId) {
        const existingItem = useStore.getState().items.find((entry) => entry.id === operation.itemId)
        if (!existingItem) continue

        const updates = {
          title: operation.content || existingItem.title,
          priority: operation.priority || existingItem.priority,
          status: operation.status || existingItem.status,
          dueDate: operation.dueDate || existingItem.dueDate,
          tags: Array.from(new Set([...(existingItem.tags || []), ...(operation.tags || [])])),
          sourceLinks: [
            ...(existingItem.sourceLinks || []),
            sourceLink,
          ],
        }

        const applyUpdate = () => {
          useStore.getState().updateItem(existingItem.id, updates, {
            actor: 'ai',
            reason: 'organize',
            markUserEdited: false,
          })
        }

        if (existingItem.userEdited) {
          toast(`Possible update for ${existingItem.title || 'untitled'}`, {
            action: {
              label: 'Apply',
              onClick: applyUpdate,
            },
          })
        } else {
          applyUpdate()
          updatedCount += 1
        }

        continue
      }

      const duplicate = useStore.getState().items.some((entry) =>
        entry.title === operation.content &&
        entry.folderId === folderId &&
        (entry.linkedNoteIds || []).includes(sourceItem.id)
      )
      if (duplicate) continue

      const createPayload = {
        title: operation.content || '',
        type: 'todo',
        messy: false,
        folderId,
        createdBy: 'ai',
        linkedNoteIds: [sourceItem.id],
        sourceLinks: [sourceLink],
        sourceSnippet: sourceLink.sourceSnippet,
        sourceRange: sourceLink.sourceRange,
        tags: operation.tags || [],
        priority: operation.priority || 'normal',
        status: operation.status || 'open',
        dueDate: operation.dueDate || null,
        workspace: sourceItem.workspace,
      }

      if (operation.parentItemId) {
        const parentItem = useStore.getState().items.find((entry) => entry.id === operation.parentItemId)
        if (parentItem && !parentItem.messy && parentItem.folderId) {
          store.createSubItem(operation.parentItemId, createPayload)
          createdCount += 1
          continue
        }
      }

      store.createItem(createPayload)
      createdCount += 1
    }

    const totalChanges = createdCount + updatedCount
    if (totalChanges > 0) {
      const summary = summarizeOperationCount(createdCount, updatedCount)
      const folderSummary = touchedFolderNames.size > 0 ? ` → ${Array.from(touchedFolderNames).join(', ')}` : ''

      toast(summary + folderSummary, {
        action: {
          label: 'Undo',
          onClick: () => {
            useStore.setState({
              items: beforeItems,
              aiFolders: beforeFolders,
              activeItemId: beforeActiveItemId,
            })
          },
        },
      })
    }
  } catch (error) {
    console.error('AI organize failed:', error)
  }

  setIsOrganizing(false)
}
