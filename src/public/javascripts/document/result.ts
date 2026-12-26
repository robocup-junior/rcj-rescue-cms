declare const competitionId:string,leagueId:string,ExcelJS:{Workbook:new()=>BrowserWorkbook};
interface ScoredDocumentTeam extends TeamSummary {score:number;details:{blockId:string;score:number;normalizedScore:number}[];document:TeamSummary['document'] & {penalty:number}}
interface EvaluationAnswer {team:TeamSummary & {document:TeamSummary['document'] & {penalty:number}};reviewer:{username:string}|null;name:string;comments:Record<string,string>}
interface ResultScope extends angular.IScope {leagueId:string;currentLang:string;displayLang:string;competitionId:string;competition:CompetitionSummary;Rleagues:Record<string,boolean>;leagues:string[];languages:{language:string;enable:boolean}[];review:SavedDocumentBlock[];scaleBlock:string[];blockTitle:Record<string,{toString():string}>;teams:ScoredDocumentTeam[];activeSortKey:string|number;refineName:string;refineCode:string;refineRegion:string;langContent(data:DocumentLocales,target:DocumentTextKey):{toString():string};changeSort(blockId:string|number):void;go(path:string):void;list_filter(value:ScoredDocumentTeam,index?:number,array?:ScoredDocumentTeam[]):number;downloadExcel():void}
var app = angular.module("DocumentResult", ['ngTouch','ngAnimate', 'ui.bootstrap', 'pascalprecht.translate', 'ngCookies']);
app.controller('DocumentResultController', ['$scope', '$uibModal', '$log', '$http', '$translate', '$sce', function ($scope: ResultScope, $uibModal: angular.ui.bootstrap.IModalService, $log: angular.ILogService, $http: angular.IHttpService, $translate: angular.translate.ITranslateService, $sce: angular.ISCEService) {

    const Toast = Swal.mixin({
        toast: true,
        position: 'top-end',
        showConfirmButton: false,
        timer: 3000
    });

    let saved_mes:string|undefined;
    $translate('document.saved').then(function (val) {
        saved_mes = val;
    }, function (translationId) {
    // = translationId;
    });

    const currentLang = $translate.proposedLanguage() || $translate.use();
    $scope.leagueId = leagueId;

    $scope.currentLang = currentLang;
    $scope.displayLang = currentLang;

    $scope.competitionId = competitionId;

    $http.get<CompetitionSummary>("/api/competitions/" + competitionId).then(function (response) {
        $scope.competition = response.data
    })

    $scope.Rleagues = {};
    $http.get<string[]>("/api/teams/leagues").then(function (response) {
        $scope.leagues = response.data;

        for(let l of $scope.leagues){
            $scope.Rleagues[l] = false;
        }
    })

    $http.get<Partial<SavedDocumentConfig>>("/api/competitions/" + competitionId + "/documents/" + leagueId + "/review").then(function (response) {
        // None until the league's form and review are written
        $scope.languages = response.data.languages || [];
        $scope.review = response.data.review || [];

        $scope.scaleBlock = [];
        $scope.blockTitle = {};

        let langConfirm = false;
        //Check 1st lang
        for(let l of $scope.languages){
            if(l.language == $scope.displayLang && l.enable){
                langConfirm = true;
                break;
            }
        }

        if(!langConfirm){
            //Set alternative lang
            for(let l of $scope.languages){
                if(l.enable){
                    $scope.displayLang = l.language;
                    break;
                }
            }
        }

        $http.get<ScoredDocumentTeam[]>(`/api/ranking/${competitionId}/${leagueId}/document`).then(function (response) {
            $scope.teams = response.data;

            $scope.blockTitle = {};
            // The blocks, from any team's results (none without teams)
            for (let block of ($scope.teams.length ? $scope.teams[0].details : [])) {
                $scope.blockTitle[block.blockId] = getBlockTitle(block.blockId);
            }

            $scope.teams.sort(function(a, b) {
                if(!a.teamCode && !b.teamCode){
                    if (a.name > b.name) {
                        return 1;
                    } else {
                        return -1;
                    }
                }else{
                    if (a.teamCode > b.teamCode) {
                        return 1;
                    } else {
                        return -1;
                    }
                }
            });
        })
    })

    $scope.langContent = function(data, target){
        data[target] = $sce.trustAsHtml(data.filter( function( value ) {
            return value.language == $scope.displayLang;
        })[0][target]);

        return(data[target]!);
    }

    function getBlockTitle(blockId:string) {
        return $scope.langContent($scope.review.find(r => r._id == blockId)!.i18n, 'title');
    }

    $scope.activeSortKey = -2;
    $scope.changeSort = function(blockId){
        let s = function(a:ScoredDocumentTeam, b:ScoredDocumentTeam){
            if(Number(blockId) == -1){
                // total score
                return b.score - a.score;
            }else{
                return b.details.find(d => d.blockId == blockId)!.score - a.details.find(d => d.blockId == blockId)!.score;
            }
        }

        $scope.teams.sort(function(a, b) {
            if(!a.teamCode && !b.teamCode){
                if (a.name > b.name) {
                    return 1;
                } else {
                    return -1;
                }
            }else{
                if (a.teamCode > b.teamCode) {
                    return 1;
                } else {
                    return -1;
                }
            }
            
        });
        if($scope.activeSortKey == blockId){
            $scope.activeSortKey = -2;
        }else{
            $scope.teams.sort(s);
            $scope.activeSortKey =  blockId;
        }
    }

    $scope.go = function (path) {
        window.location.href = path
    }

    $scope.refineName = "";
    $scope.refineCode = "";
    $scope.refineRegion = "";

    $scope.list_filter = function (value, index, array) {
        return (~value.name.indexOf($scope.refineName)) && (~value.teamCode.indexOf($scope.refineCode)) && (~value.country.indexOf($scope.refineRegion))
    }

    function teamSort(item1:EvaluationAnswer, item2:EvaluationAnswer){
        if(item1.team.teamCode > item2.team.teamCode) return 1;
        if(item1.team.teamCode < item2.team.teamCode) return -1;
        if(item1.team.name > item2.team.name) return 1;
        if(item1.team.name < item2.team.name) return -1;
        return 0;
    }

    $scope.downloadExcel = function(){
        $http.get<EvaluationAnswer[]>("/api/document/reviews/"+ competitionId).then(function (response) {
            let answers = response.data.filter(d => d.team.league == leagueId).sort(teamSort);
            console.log(answers)

            let workbook = new ExcelJS.Workbook();
            workbook.creator = 'RCJ CMS';
            workbook.created = new Date();
            workbook.modified = new Date();

            let sheet = workbook.addWorksheet('Evaluation');

            sheet.getRow(1).getCell(1).value = $scope.competition.name;

            sheet.getColumn('B').width = 20;

            sheet.getRow(3).getCell(1).value = "Code";
            sheet.getRow(3).getCell(2).value = "Name";
            sheet.getRow(3).getCell(3).value = "Region";
            sheet.getRow(3).getCell(4).value = "Penalty";
            sheet.getRow(3).getCell(5).value = "Evaluator";

            // Block title & Question title
            let row = 2;
            let col = 6;
            let lastCol = 6;
            for(let b of $scope.review){
                sheet.getRow(row).getCell(col).value = $scope.langContent(b.i18n, 'title').toString();
                sheet.getRow(row).getCell(col).fill = {
                    type: 'pattern',
                    pattern:'solid',
                    fgColor: {argb: `${b.color}`}
                };
                    
                for(let q of b.questions){
                    sheet.getRow(row+1).getCell(col).value = $scope.langContent(q.i18n, 'question').toString();
                    col += 1;
                }
                if(lastCol != col-1)
                sheet.mergeCells(row,lastCol,row,col-1);
                lastCol = col;
            }

            row = 4;
            for(let a of answers) {
                sheet.getRow(row).getCell(1).value = a.team.teamCode;
                sheet.getRow(row).getCell(2).value = a.team.name;
                sheet.getRow(row).getCell(3).value = a.team.country;
                sheet.getRow(row).getCell(4).value = a.team.document.penalty;
                sheet.getRow(row).getCell(5).value = a.reviewer?a.reviewer.username:a.name;
                col = 6;
                for(let b of $scope.review){
                    for(let q of b.questions){
                        let cc = a.comments[q._id];
                        if (cc != undefined) {
                            switch(q.type) {
                                case 'scale':
                                    if(cc != "") sheet.getRow(row).getCell(col).value = Number(cc);
                                    break;
                                case 'input':
                                    // The text of the comment, parsed where nothing of it is run (an
                                    // element's innerHTML would load its images, with their onerror)
                                    let d = new DOMParser().parseFromString(cc, 'text/html');
                                    sheet.getRow(row).getCell(col).value = d.body.textContent;
                                    break;
                                case 'select':
                                    let val = q.i18n.find(i=>i.language == $scope.displayLang)!.options!.find(o=>o.value == cc)!.text;
                                    if(isNaN(Number(val))) sheet.getRow(row).getCell(col).value = val;
                                    else sheet.getRow(row).getCell(col).value = Number(val);
                                    break;
                                default:
                                    sheet.getRow(row).getCell(col).value = cc;
                            }
                        }
                        col ++;
                    }
                }
                row ++;
            }

            let sheet2 = workbook.addWorksheet('EvaluationScore');
            sheet2.getRow(1).getCell(1).value = $scope.competition.name;

            sheet2.getColumn('B').width = 20;

            sheet2.getRow(3).getCell(1).value = "Code";
            sheet2.getRow(3).getCell(2).value = "Name";
            sheet2.getRow(3).getCell(3).value = "Region";
            sheet2.getRow(3).getCell(4).value = "Penalty";

            // Block title & Question title
            row = 3;
            col = 6;
            lastCol = 6;
            for(let b of $scope.teams[0].details){
                sheet2.getRow(row).getCell(col).value = $scope.blockTitle[b.blockId].toString();
                sheet2.getRow(row).getCell(col + 1).value = $scope.blockTitle[b.blockId].toString() + " (Normalized)";
                col += 2;
            }
            
            row ++;
            for(let team of $scope.teams){
                sheet2.getRow(row).getCell(1).value = team.teamCode;
                sheet2.getRow(row).getCell(2).value = team.name;
                sheet2.getRow(row).getCell(3).value = team.country;
                sheet2.getRow(row).getCell(4).value = team.document.penalty;

                col = 6;
                for (let b of team.details) {
                    sheet2.getRow(row).getCell(col).value = b.score;
                    sheet2.getRow(row).getCell(col + 1).value = b.normalizedScore
                    col +=2;
                }
                row ++;
            }

            workbook.xlsx.writeBuffer( {
                base64: true
            })
            .then( function (xls64) {
                // build anchor tag and attach file (works in chrome)
                var a = document.createElement("a");
                var data = new Blob([xls64], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });

                var url = URL.createObjectURL(data);
                a.href = url;
                a.download = `${$scope.competition.name} - ${leagueId}.xlsx`;
                document.body.appendChild(a);
                a.click();
                setTimeout(function() {
                        document.body.removeChild(a);
                        window.URL.revokeObjectURL(url);
                    },
                    0);
            })
            .catch(function(error) {
                console.log(error.message);
            });
        });
    }
}]);

// Type-only file boundary; the asset builder retains classic-script globals.
export {};
