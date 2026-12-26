declare const competitionId:string,leagueId:string;
interface ManagedMap {_id:string;name:string;parent?:string|null;children?:ManagedMap[]}
interface MapPrintSettings {exportType:string;exportFormat:string;paperSize:string;includeLetterVictims:boolean;includeCognitiveTargets:boolean}
interface MapScope extends angular.IScope {competitionId:string;competition:CompetitionSummary;league:CompetitionLeague;maps:ManagedMap[];groupedMaps:ManagedMap[];selectedMaps:Record<string,boolean>;allSelected:boolean;toggleSelect(map:ManagedMap,event?:Event):void;selectAll():void;getSelectedCount():number;removeMap(map:ManagedMap,event?:Event):void;openPrintModal():void;go(path:string):void}
interface MapPrintScope extends angular.IScope {settings:MapPrintSettings;league:CompetitionLeague;ok():void;cancel():void}
var app = angular.module("MapAdmin", ['ngTouch','pascalprecht.translate', 'ngCookies', 'ui.bootstrap']);
app.controller("MapAdminController", ['$scope', '$http', '$uibModal', function ($scope: MapScope, $http: angular.IHttpService, $uibModal: angular.ui.bootstrap.IModalService) {
    $scope.competitionId = competitionId

    

    $http.get<CompetitionSummary>("/api/competitions/" + competitionId).then(function (response) {
        $scope.competition = response.data
        $scope.league = response.data.leagues.find((l) => l.league == leagueId)!;
        updateMapList()
    })

    $scope.selectedMaps = {};
    $scope.allSelected = false;

    $scope.toggleSelect = function (map, event) {
        if (event) {
            event.stopPropagation();
        }
        $scope.selectedMaps[map._id] = !$scope.selectedMaps[map._id];
        updateAllSelectedState();
    }

    $scope.selectAll = function () {
        $scope.allSelected = !$scope.allSelected;
        for (let map of $scope.maps) {
            $scope.selectedMaps[map._id] = $scope.allSelected;
        }
    }

    function updateAllSelectedState() {
        if (!$scope.maps || $scope.maps.length === 0) {
            $scope.allSelected = false;
            return;
        }
        let all = true;
        for (let map of $scope.maps) {
            if (!$scope.selectedMaps[map._id]) {
                all = false;
                break;
            }
        }
        $scope.allSelected = all;
    }

    $scope.getSelectedCount = function () {
        let count = 0;
        for (let id in $scope.selectedMaps) {
            if ($scope.selectedMaps[id]) count++;
        }
        return count;
    }
    $scope.removeMap = function (map, event) {
        if (event) {
            event.stopPropagation();
        }
        Swal.fire({
            title: 'Delete Map?',
            text: "Are you sure you want to remove the map: " + map.name + "?",
            type: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#ef4444',
            cancelButtonColor: '#94a3b8',
            confirmButtonText: 'Yes, delete it!',

        }).then((result) => {
            if (result.value) {
                $http.delete("/api/maps/" + $scope.league.type + "/" + map._id).then(function (response) {
                    Swal.fire({
                        title: 'Deleted!',
                        text: 'The map has been removed.',
                        type: 'success',

                    });
                    updateMapList();
                }, function (error: BrowserHttpError) {
                    Swal.fire(
                        'Error!',
                        'Failed to delete the map.',
                        'error'
                    );
                });
            }
        });
    }

    function updateMapList() {
        $http.get<ManagedMap[]>("/api/competitions/" + competitionId +
            "/" + $scope.league.league + "/maps").then(function (response) {
            $scope.maps = response.data;
            
            const allMaps = angular.copy(response.data);
            const parents = allMaps.filter(m => !m.parent);
            const children = allMaps.filter(m => m.parent);
            
            parents.forEach(p => {
                p.children = children.filter(c => c.parent === p._id);
            });
            
            // Also include orphaned children just in case
            const orphanedChildren = children.filter(c => !parents.some(p => p._id === c.parent));
            
            $scope.groupedMaps = parents.concat(orphanedChildren);
            updateAllSelectedState();
        })
    }
    
    $scope.openPrintModal = function () {
        var modalInstance = $uibModal.open({
            templateUrl: 'printSettingsModal.html',
            controller: 'PrintSettingsModalController',
            size: 'lg',
            resolve: {
                settings: function () {
                    return {
                        exportType: 'Maps',
                        exportFormat: 'PDF',
                        paperSize: 'A4',
                        includeLetterVictims: false,
                        includeCognitiveTargets: true
                    };
                },
                league: function () {
                    return $scope.league;
                }
            }
        });

        modalInstance.result.then(function (settings:MapPrintSettings) {
            const selectedIds:string[] = [];
            for (let id in $scope.selectedMaps) {
                if ($scope.selectedMaps[id]) selectedIds.push(id);
            }
            const ids = selectedIds.join(',');
            
            let url = `/api/maps/${$scope.league.type}/export?competition=${competitionId}&league=${leagueId}&ids=${ids}`;
            
            if (settings.exportType === 'Targets') {
                url += `&type=targets&paperSize=${settings.paperSize}&includeLetterVictims=${settings.includeLetterVictims}&includeCognitiveTargets=${settings.includeCognitiveTargets}`;
            } else if (settings.exportType === 'Scoresheets') {
                url += `&type=scoresheets&rule=2026`;
            } else if (settings.exportType === 'Maps') {
                url += `&type=maps&format=${settings.exportFormat.toLowerCase()}&paperSize=${settings.paperSize}`;
                
                if (settings.exportFormat === 'PNG') {
                    // Trigger individual downloads for PNG
                    selectedIds.forEach(id => {
                        const link = document.createElement('a');
                        link.href = `/api/maps/${$scope.league.type}/image/${id}`;
                        link.download = `${id}.png`;
                        link.style.display = 'none';
                        document.body.appendChild(link);
                        link.click();
                        setTimeout(() => {
                            document.body.removeChild(link);
                        }, 100);
                    });
                    return;
                }
            }
            
            if (url) {
                window.open(url, '_blank');
            }
        }, function () {
            // Cancelled
        });
    }

    $scope.go = function (path) {
        window.location.href = path
    }
}])

app.controller('PrintSettingsModalController', ['$scope', '$uibModalInstance', 'settings', 'league', function ($scope: MapPrintScope, $uibModalInstance: angular.ui.bootstrap.IModalInstanceService, settings:MapPrintSettings, league:CompetitionLeague) {
    $scope.settings = settings;
    $scope.league = league;

    $scope.ok = function () {
        $uibModalInstance.close($scope.settings);
    };

    $scope.cancel = function () {
        $uibModalInstance.dismiss('cancel');
    };
}]);

// Type-only file boundary; the asset builder retains classic-script globals.
export {};
