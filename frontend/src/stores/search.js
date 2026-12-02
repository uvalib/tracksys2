import { defineStore } from 'pinia'
import axios from 'axios'
import { useSystemStore } from './system'

export const useSearchStore = defineStore('search', {
	state: () => ({
      query: "",
      scope: "all",
      searched: false,
      unitValid: false,
      view: "",               // name of the view for below. used in client query params
      components: {
         limit: 30,
         scroll: "",
         total: 0,
         hits: [],
         filters: []
      },
      masterFiles: {
         limit: 30,
         scroll: "",
         total: 0,
         hits: [],
         filters: []
      },
      metadata: {
         limit: 30,
         scroll: "",
         total: 0,
         hits: [],
         filters: []
      },
      orders: {
         limit: 30,
         scroll: "",
         total: 0,
         hits: [],
         filters: []
      },
      units: {
         limit: 30,
         scroll: "",
         total: 0,
         hits: [],
         filters: []
      },
      searchPHash: 0,
      similarSearch: false,
      distance: 5,
      similarImages: {
         total: 0,
         hits: [],
      },
	}),
	getters: {
      hasResults: state => {
         return state.masterFiles.total > 0 || state.metadata.total > 0 ||
            state.orders.total > 0 || state.components.total > 0 || state.units.total > 0
      },
      filtersAsQueryParam: state => {
         return (filterTarget) => {
            let tgtFilters = null
            if (filterTarget == "components") {
               tgtFilters = state.components.filters
            } else if (filterTarget == "masterfiles") {
               tgtFilters = state.masterFiles.filters
            } else if (filterTarget == "metadata") {
               tgtFilters = state.metadata.filters
            } else if (filterTarget == "orders") {
               tgtFilters = state.orders.filters
            } else if (filterTarget == "units") {
               tgtFilters = state.units.filters
            }else {
               return ""
            }
            if (tgtFilters != null && tgtFilters.length > 0) {
               let out = {type: filterTarget, params: []}
               tgtFilters.forEach( fv => out.params.push(`${fv.field}|${fv.match}|${fv.value}`) )
               return JSON.stringify(out)
            }
            return ""
         }
      }
	},
	actions: {
      resetSearch( scope = "all") {
         if (scope == "all") {
            this.$reset()
         } else if (scope == "components") {
            this.components.scroll = ""
            this.components.total = 0
            this.components.hits = []
         } else if (scope == "masterfiles") {
            this.masterFiles.scroll = ""
            this.masterFiles.total = 0
            this.masterFiles.hits = []
         } else if (scope == "metadata") {
            this.metadata.scroll = ""
            this.metadata.total = 0
            this.metadata.hits = []
         } else if (scope == "orders") {
            this.orders.scroll = ""
            this.orders.total = 0
            this.orders.hits = []
         } else if (scope == "units") {
            this.units.scroll = ""
            this.units.total = 0
            this.units.hits = []
         }
      },

      setFilter( filterQueryParm) {
         let parsedFilters = []
         let filterObj = JSON.parse(filterQueryParm)
         filterObj.params.forEach( f => {
            let bits = f.split("|") // ex: title|contains|charlottesville
            parsedFilters.push({field: bits[0].trim(), match: bits[1].trim(), value: bits[2].trim()})
         })
         if (filterObj.type == "components") {
            this.components.filters = parsedFilters
         } else if (filterObj.type == "masterfiles") {
            this.masterFiles.filters = parsedFilters
         } else if (filterObj.type == "metadata") {
            this.metadata.filters = parsedFilters
         } else if (filterObj.type == "orders") {
            this.orders.filters = parsedFilters
         } else if (filterObj.type == "units") {
            this.units.filters = parsedFilters
         }
      },

      async uploadSearchImage( file ) {
         const system = useSystemStore()
         system.working = true

         let formData = new FormData()
         formData.append('imageSearch', file)
         await axios.post(`/upload_search_image`, formData, {
            headers: {
               'Content-Type': 'multipart/form-data',
            }
         }).then(( resp ) => {
            this.searchPHash = resp.data
            this.imageSearch()
         }).catch( e => {
            system.setError(e)
            system.working = false
         })
      },

      resetImageSearch() {
         this.similarImages = {
            total: 0,
            hits: [],
         }
         this.searchPHash = 0
      },

      imageSearch( ) {
         const system = useSystemStore()
         system.working = true
         this.similarSearch = true
         this.similarImages = {
            total: 0,
            hits: [],
         }
         axios.get(`/api/search/images?phash=${ this.searchPHash }&distance=${this.distance}`).then(response => {
            this.similarImages.hits = response.data.hits
            this.similarImages.total = response.data.total
            system.working = false
         }).catch( e => {
            system.setError(e)
            system.working = false
         })
      },

      executeSearch( scopeOverride ) {
         const system = useSystemStore()
         // system.working = true
         // console.log("exec search. scopeOverride: ["+scopeOverride+", scope: "+this.scope+", view: "+this.view)

         // this lets secondary queries on specific item types with different filter and paginiation settings
         // Ex; initial scope is all, but user is viewing masterfiles and goes to next page. Override scope to masterfiles
         // and apply the pagination changes
         let tgtScope = scopeOverride
         if ( !tgtScope ) {
            tgtScope = this.scope
         }

         let url = `/api/search?scope=${tgtScope}&q=${encodeURIComponent(this.query)}`

         if (tgtScope == "components") {
            url += `&limit=${this.components.limit}`
            if (this.components.scroll != "") {
               url += `&scroll=${this.components.scroll}`
            }
         } else if (tgtScope == "masterfiles") {
            url += `&limit=${this.masterFiles.limit}`
            if (this.masterFiles.scroll != "") {
               url += `&scroll=${this.masterFiles.scroll}`
            }
         } else if (tgtScope == "metadata") {
            url += `&limit=${this.metadata.limit}`
            if (this.metadata.scroll != "") {
               url += `&scroll=${this.metadata.scroll}`
            }
         } else if (tgtScope == "orders") {
            url += `&limit=${this.orders.limit}`
            if (this.orders.scroll != "") {
               url += `&scroll=${this.orders.scroll}`
            }
         } else if (tgtScope == "units") {
            url += `&limit=${this.units.limit}`
            if (this.units.scroll != "") {
               url += `&scroll=${this.units.scroll}`
            }
         }

         // filter is always based on active view
         let filterParam = this.filtersAsQueryParam(this.view)
         if ( filterParam != "") {
            url += `&filters=${filterParam}`
         }

         console.log("SEARCH URL "+url)
         axios.get(url).then(response => {
            if (tgtScope == "components" || tgtScope == "all") {
               this.components.hits.push(...response.data.components.hits)
               this.components.scroll = response.data.components.scroll
               if (this.components.total == 0) {
                  this.components.total = response.data.components.total
               }
            }
            if (tgtScope == "masterfiles" || tgtScope == "all") {
               this.masterFiles.hits.push(...response.data.masterFiles.hits)
               this.masterFiles.scroll = response.data.masterFiles.scroll
               if (this.masterFiles.total == 0) {
                  this.masterFiles.total = response.data.masterFiles.total
               }
            }
            if (tgtScope == "metadata" || tgtScope == "all") {
               this.metadata.hits.push(...response.data.metadata.hits)
               this.metadata.scroll = response.data.metadata.scroll
               if (this.metadata.total == 0) {
                  this.metadata.total = response.data.metadata.total
               }
            }
            if (tgtScope == "orders" || tgtScope == "all") {
               this.orders.hits.push(...response.data.orders.hits)
               this.orders.scroll = response.data.orders.scroll
               if (this.orders.total == 0) {
                  this.orders.total = response.data.orders.total
               }
            }
            if (tgtScope == "units" || tgtScope == "all") {
               this.units.hits.push(...response.data.units.hits)
               this.units.scroll = response.data.units.scroll
               if (this.units.total == 0) {
                  this.units.total = response.data.units.total
               }
            }
            if ( scopeOverride ) {
               this.view = scopeOverride
            }
            else if ( this.scope == "all" ) {
               if ( this.orders.total > 0) {
                  this.view = "orders"
               } else if  ( this.metadata.total > 0) {
                  this.view = "metadata"
               } else if  ( this.masterFiles.total > 0) {
                  this.view = "masterfiles"
               } else if  ( this.components.total > 0) {
                  this.view = "components"
               } else if  ( this.units.total > 0) {
                  this.view = "units"
               }
            } else {
               this.view = tgtScope
            }
            this.searched = true
         }).catch( e => {
            system.setError(e)
         })
      },

      downloadCSV( data, columns ) {
         let target = null 
         if ( data == "orders" ) {
            target = this.orders.hits
         } else if  ( data == "metadata" ) {
            target = this.metadata.hits
         } else if  ( data == "masterfiles" ) {
            target = this.masterFiles.hits
         } else if  ( data == "components" ) {
            target = this.components.hits
         } else if  ( data == "units" ) {
            target = this.units.hits
         }

         // columns is an array of objects that defines the table columns
         // extract the data necessary to generate the CSV export: 
         //    column name and order of data fields
         const header = columns.map( c => `"${c.header}"`)
         const sequence = columns.map( c => c.accessorKey )

         let csv = "data:text/csv;charset=utf-8,"
         csv += (header.join(",")+"\n")
         target.forEach( r => {
            sequence.forEach( fieldName => {
               let val = `${r[fieldName]}`
               if ( val == null ) val = ""
               val = val.replaceAll("\"", "'")
               csv += `"${val}",`
            })
            csv += "\n"
         })

         // add BOM to ensure excel can handle the utf-8 encoding and create a blob to download
         const csvWithBOM = '\uFEFF' + csv
         const blob = new Blob([csvWithBOM], { type: 'text/csv;charset=utf-8;' })
         
         // do the download
         const url = URL.createObjectURL(blob)
         const link = document.createElement('a')
         link.href = url
         link.download = "search_results.csv"
         document.body.appendChild(link)
         link.click()
         document.body.removeChild(link)
         URL.revokeObjectURL(url)
      },

      setActiveView( viewName ) {
         this.view = viewName
      }
	},
})