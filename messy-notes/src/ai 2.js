/**
 * AI Organizing Layer
 *
 * Processes messy items through Claude API to create folders and organized todos.
 * Messy items only ever become organized TODOS (never organized notes).
 * Runs in the background with debouncing (5s after typing stops).
 */

import useStore from './store'

const ORGANIZE_PROMPT = `You are an AI assistant that organizes messy notes into structured folders and todos.

Given the user's messy notes and existing organized items, analyze the content and produce:
1. Folders for organizing (e.g., Apartment Search, Chrome Extension, Health, Finance)
2. Todos extracted from the notes, each assigned to a folder
3. Sub-todos that logically belong under an existing organized item

Rules:
- Don't create too many folders (3-8 is ideal)
- Each todo should link back to its source note
- Todos should be cleaned up / actionable versions of messy input
- Detect priorities: "urgent", "asap", "p1" → high priority
- ALL organized items are TODOS — never create organized "notes"
- If content doesn't fit any folder, leave it unorganized
- Be smart about connecting related content across different notes
- Keep todo text concise but complete
- If a todo logically fits as a sub-task of an existing organized item, set "parentItemId" to that item's ID instead of creating a new top-level todo
- Only create sub-items under ORGANIZED items (not messy items)

Respond with JSON only:
{
  "folders": [
    { "name": "Folder Name" }
  ],
  "items": [
    {
      "content": "Actionable todo extracted from the content",
      "folderName": "Folder Name",
      "sourceNoteIndex": 0,
      "tags": ["tag1"],
      "priority": "high|normal|low",
      "parentItemId": null
    }
  ]
}
`

let debounceTimer = null

export function scheduleOrganize() {
  if (debounceTimer) clearTimeout(debounceTimer)
  debounceTimer = setTimeout(runOrganize, 5000)
}

export async function runOrganize() {
  const store = useStore.getState()
  const { items, apiKey, setIsOrganizing } = store

  if (!apiKey || items.length === 0) return

  // Only process messy items that have content
  const messyItems = items.filter((i) =>
    i.messy && !i.archived && !i.parentItemId &&
    i.body && i.body.replace(/<[^>]*>/g, '').trim()
  )
  if (messyItems.length === 0) return

  setIsOrganizing(true)

  try {
    const notesText = messyItems
      .map((item, i) => `--- Note ${i} (${item.title || 'Untitled'}) ---\n${item.body.replace(/<[^>]*>/g, '')}`)
      .join('\n\n')

    // Include existing organized items so AI can create sub-items under them
    const organizedItems = items.filter((i) =>
      !i.messy && !i.archived && !i.parentItemId && i.folderId
    )
    const existingContext = organizedItems.length > 0
      ? `\n\nExisting organized items (you can create sub-todos under these by setting parentItemId):\n${organizedItems.map((i) => `- [${i.id}] ${i.title} (folder: ${store.aiFolders.find((f) => f.id === i.folderId)?.name || 'unknown'})`).join('\n')}`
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
        max_tokens: 2048,
        messages: [
          {
            role: 'user',
            content: `${ORGANIZE_PROMPT}\n\nHere are the user's notes:\n\n${notesText}${existingContext}`,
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

    // Create/merge folders
    const folderMap = {}
    for (const f of result.folders || []) {
      const existing = store.aiFolders.find(
        (ef) => ef.name.toLowerCase() === f.name.toLowerCase()
      )
      if (existing) {
        folderMap[f.name] = existing.id
      } else {
        const firstItemForFolder = (result.items || []).find(
          (i) => i.folderName === f.name
        )
        const wsItem = firstItemForFolder
          ? messyItems[firstItemForFolder.sourceNoteIndex]
          : null
        store.addAIFolder({
          name: f.name,
          workspace: wsItem?.workspace || null,
        })
        const updated = useStore.getState()
        const newFolder = updated.aiFolders[updated.aiFolders.length - 1]
        folderMap[f.name] = newFolder.id
      }
    }

    // Add organized todos (always type: 'todo')
    for (const item of result.items || []) {
      const folderId = folderMap[item.folderName]
      if (!folderId) continue

      const sourceItem = messyItems[item.sourceNoteIndex]
      if (!sourceItem) continue

      // Skip if similar item already exists
      const existingItems = useStore.getState().items
      const isDuplicate = existingItems.some(
        (ei) =>
          ei.folderId === folderId &&
          (ei.linkedNoteIds || []).includes(sourceItem.id) &&
          ei.title === item.content
      )
      if (isDuplicate) continue

      // If AI specified a parent item, validate it exists and is organized
      const parentId = item.parentItemId || null
      if (parentId) {
        const parentItem = existingItems.find((ei) => ei.id === parentId)
        if (!parentItem || parentItem.messy || !parentItem.folderId) {
          // Invalid parent — create as top-level instead
          store.createItem({
            title: item.content,
            type: 'todo',
            messy: false,
            folderId,
            createdBy: 'ai',
            linkedNoteIds: [sourceItem.id],
            tags: item.tags || [],
            priority: item.priority || 'normal',
            workspace: sourceItem.workspace,
          })
          continue
        }
        // Create as sub-item under the parent
        store.createSubItem(parentId, {
          title: item.content,
          type: 'todo',
          messy: false,
          createdBy: 'ai',
          linkedNoteIds: [sourceItem.id],
          tags: item.tags || [],
          priority: item.priority || 'normal',
        })
      } else {
        store.createItem({
          title: item.content,
          type: 'todo',
          messy: false,
          folderId,
          createdBy: 'ai',
          linkedNoteIds: [sourceItem.id],
          tags: item.tags || [],
          priority: item.priority || 'normal',
          workspace: sourceItem.workspace,
        })
      }
    }
  } catch (err) {
    console.error('AI organize failed:', err)
  }

  setIsOrganizing(false)
}
