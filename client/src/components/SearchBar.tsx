import React, { useState } from 'react'
import { Search } from 'lucide-react'
import { useAssetStore } from '@/store/assetStore'
import { cn } from '@/lib/utils'

interface SearchBarProps {
  onSearch: (query: string) => Promise<void>
  isLoading?: boolean
}

export function SearchBar({ onSearch, isLoading = false }: SearchBarProps) {
  const [query, setQuery] = useState<string>('')
  const { clearSearch } = useAssetStore()

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    
    if (!query.trim()) {
      clearSearch()
      return
    }
    
    await onSearch(query.trim())
  }

  const handleInputChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const newQuery = event.target.value
    setQuery(newQuery)
    
    // Clear search when input is empty
    if (!newQuery.trim()) {
      clearSearch()
    }
  }

  return (
    <form onSubmit={handleSubmit} className="w-full max-w-2xl mx-auto">
      <div className="relative">
        <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-slate-400 h-4 w-4" />
        <input
          type="text"
          value={query}
          onChange={handleInputChange}
          placeholder="Search with natural language"
          disabled={isLoading}
          className={cn(
            "w-full pl-10 pr-4 py-3 bg-white border border-slate-200 rounded-full",
            "focus:outline-none focus:ring-2 focus:ring-slate-400 focus:border-transparent",
            "placeholder:text-slate-400 text-slate-900",
            "disabled:bg-slate-50 disabled:cursor-not-allowed",
            isLoading && "animate-pulse"
          )}
        />
      </div>
    </form>
  )
}
